
import mongoose from 'mongoose';
import { Activity, Feedback, Team, User, Workout } from '../models/index.js';

type ServiceError = Error & { status: number };

function createError(message: string, status: number): ServiceError {
  return Object.assign(new Error(message), { status });
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function listActivities() {
  return Activity.find()
    .populate('user', 'name')
    .populate('team', 'name')
    .lean();
}

// Return user IDs and names for frontend display.
export async function listUsers() {
  return User.find().select('_id name').lean();
}

// Save feedback submitted by a user.
export async function createFeedback(input: unknown) {
  if (!isObject(input)) {
    throw createError('Feedback request must be an object', 400);
  }

  const { userEmail, response } = input;

  const validResponses = [
    'too_easy',
    'just_right',
    'too_difficult',
    'more_running',
  ];

  if (
    typeof userEmail !== 'string' ||
    !userEmail.trim() ||
    typeof response !== 'string' ||
    !validResponses.includes(response)
  ) {
    throw createError(
      'Valid userEmail and feedback response are required',
      400,
    );
  }

  const user = await User.findOne({ email: userEmail.trim() });

  if (!user) {
    throw createError('User not found', 404);
  }

  const feedback = await Feedback.create({
    user: user._id,
    response,
  });

  return feedback.toObject();
}

// Retrieve the latest feedback submitted by a user.
export async function getLatestFeedback(userEmail: string) {
  if (!userEmail || typeof userEmail !== 'string') {
    throw createError('A valid user email is required', 400);
  }

  const user = await User.findOne({ email: userEmail });

  if (!user) {
    throw createError('User not found', 404);
  }

  return Feedback.findOne({ user: user._id })
    .sort({ createdAt: -1 })
    .lean();
}

export async function createActivity(input: unknown) {
  if (!isObject(input)) {
    throw createError('Activity request must be an object', 400);
  }

  const { userId, teamId, type, minutes } = input;

  if (
    typeof userId !== 'string' ||
    typeof teamId !== 'string' ||
    typeof type !== 'string' ||
    !type.trim() ||
    typeof minutes !== 'number' ||
    !Number.isFinite(minutes) ||
    minutes <= 0
  ) {
    throw createError('Valid userId, teamId, type and minutes are required', 400);
  }

  if (
    !mongoose.Types.ObjectId.isValid(userId) ||
    !mongoose.Types.ObjectId.isValid(teamId)
  ) {
    throw createError('Invalid user or team ID', 400);
  }

  const [user, team] = await Promise.all([
    User.findById(userId),
    Team.findById(teamId),
  ]);

  if (!user) {
    throw createError('User not found', 404);
  }

  if (!team) {
    throw createError('Team not found', 404);
  }

  const activity = await Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });

  return Activity.findById(activity._id)
    .populate('user', 'name')
    .populate('team', 'name')
    .lean();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isObject(input)) {
    throw createError('Team request must be an object', 400);
  }

  const { name, mascot, members = [] } = input;

  if (typeof name !== 'string' || !name.trim()) {
    throw createError('Team name is required', 400);
  }

  if (typeof mascot !== 'string' || !mascot.trim()) {
    throw createError('Team mascot is required', 400);
  }

  if (!Array.isArray(members)) {
    throw createError('Team members must be an array', 400);
  }

  const memberIds: string[] = [];

  for (const memberId of members) {
    if (
      typeof memberId !== 'string' ||
      !mongoose.Types.ObjectId.isValid(memberId)
    ) {
      throw createError('Invalid team member ID', 400);
    }

    memberIds.push(memberId);
  }

  if (memberIds.length > 0) {
    const existingMembers = await User.countDocuments({
      _id: { $in: memberIds },
    });

    if (existingMembers !== new Set(memberIds).size) {
      throw createError('One or more team members do not exist', 404);
    }
  }

  const team = await Team.create({
    name: name.trim(),
    mascot: mascot.trim(),
    members: memberIds,
  });

  return team.toObject();
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate([
    {
      $group: {
        _id: '$team',
        totalPoints: { $sum: '$points' },
      },
    },
    {
      $sort: {
        totalPoints: -1,
        _id: 1,
      },
    },
  ]);

  const teamIds = totals.map((item) => item._id);

  const teams = await Team.find({
    _id: { $in: teamIds },
  }).select('_id name').lean();

  const teamNames = new Map(
    teams.map((team) => [team._id.toString(), team.name]),
  );

  return totals
    .filter((item) => teamNames.has(item._id.toString()))
    .map((item, index) => ({
      teamName: teamNames.get(item._id.toString())!,
      totalPoints: item.totalPoints,
      rank: index + 1,
    }));
}

export async function suggestWorkouts(userEmail: string) {
  if (!userEmail || typeof userEmail !== 'string') {
    throw createError('A valid user email is required', 400);
  }

  const user = await User.findOne({
    email: userEmail,
  }).lean();

  if (!user) {
    throw createError('User not found', 404);
  }

  // Read the latest feedback from this user.
  const latestFeedback = await Feedback.findOne({
    user: user._id,
  })
    .sort({ createdAt: -1 })
    .lean();

  // Use feedback to influence the preferred workout focus.
  const preferredFocus =
    latestFeedback?.response === 'more_running'
      ? 'endurance'
      : user.fitnessGoal.toLowerCase();

  const recentActivities = await Activity.find({
    user: user._id,
  })
    .sort({ occurredAt: -1 })
    .limit(10)
    .lean();

  const activityTypes = recentActivities.map((activity) =>
    activity.type.toLowerCase(),
  );

  const fitnessGoal = user.fitnessGoal.toLowerCase();

  // Prefer the user's stated fitness goal or feedback preference.
  let matchingWorkout = await Workout.findOne({
    focus: preferredFocus,
  }).lean();

  // If no goal-specific workout exists, consider recent activities.
  if (!matchingWorkout) {
    const activityFocus = activityTypes.find((type) =>
      ['endurance', 'strength', 'flexibility', 'cardio'].includes(type),
    );

    if (activityFocus) {
      matchingWorkout = await Workout.findOne({
        focus: activityFocus,
      }).lean();
    }
  }

  // Map common activity types to appropriate workout focuses.
  if (!matchingWorkout && activityTypes.length > 0) {
    const latestActivity = activityTypes[0];

    const focus =
      latestActivity === 'run' || latestActivity === 'cycle'
        ? 'endurance'
        : latestActivity === 'strength'
          ? 'strength'
          : null;

    if (focus) {
      matchingWorkout = await Workout.findOne({ focus }).lean();
    }
  }

  // Do not recommend an unrelated workout when no match exists.
  if (!matchingWorkout) {
    return [];
  }

  // Adjust the returned recommendation using the latest feedback.
  const recommendedWorkout = { ...matchingWorkout };

  if (latestFeedback?.response === 'too_easy') {
    recommendedWorkout.difficulty =
      recommendedWorkout.difficulty === 'beginner'
        ? 'moderate'
        : 'challenging';

    recommendedWorkout.minutes += 5;
  } else if (latestFeedback?.response === 'too_difficult') {
    recommendedWorkout.difficulty = 'beginner';

    recommendedWorkout.minutes = Math.max(
      10,
      recommendedWorkout.minutes - 5,
    );
  }

  let reason = activityTypes.length > 0
    ? `Recommended because your ${fitnessGoal} goal and recent ${activityTypes[0]} activity support this workout.`
    : `Recommended because it supports your ${fitnessGoal} fitness goal.`;

  if (latestFeedback?.response === 'too_easy') {
    reason =
      'Adjusted to a more challenging workout because you said your previous workout was too easy.';
  } else if (latestFeedback?.response === 'just_right') {
    reason =
      'Your feedback said the previous difficulty was just right, so the workout difficulty is maintained.';
  } else if (latestFeedback?.response === 'too_difficult') {
    reason =
      'Adjusted to an easier workout because you said your previous workout was too difficult.';
  } else if (latestFeedback?.response === 'more_running') {
    reason =
      'Prioritised endurance workouts because you requested more running exercises.';
  }

  return [
    {
      ...recommendedWorkout,
      reason,
    },
  ];
}

export { User };
