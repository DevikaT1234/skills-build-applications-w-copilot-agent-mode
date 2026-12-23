
import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

const USER_EMAIL = 'mona@example.com';

type FeedbackOption =
  | 'too_easy'
  | 'just_right'
  | 'too_difficult'
  | 'more_running';

type WorkoutSuggestion = {
  title?: string;
  focus?: string;
  minutes?: number;
  difficulty?: string;
  reason?: string;
};

type WorkoutResponse = {
  suggestions: WorkoutSuggestion[];
};

type FeedbackResponse = {
  feedback: {
    response: FeedbackOption;
  } | null;
};

const feedbackOptions: { value: FeedbackOption; label: string }[] = [
  { value: 'too_easy', label: 'Too easy' },
  { value: 'just_right', label: 'Just right' },
  { value: 'too_difficult', label: 'Too difficult' },
  { value: 'more_running', label: 'More running' },
];

export default function Workouts() {
  const [suggestions, setSuggestions] = useState<WorkoutSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState<FeedbackOption | ''>('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');

  async function loadSuggestions() {
    const encodedEmail = encodeURIComponent(USER_EMAIL);

    // Load workout recommendations first.
    const workoutData = await getJson<WorkoutResponse>(
      `/api/workouts/suggestions/${encodedEmail}`
    );

    setSuggestions(workoutData.suggestions);

    // Load saved feedback independently.
    // A feedback GET failure must not hide workout recommendations.
    try {
      const feedbackData = await getJson<FeedbackResponse>(
        `/api/feedback/${encodedEmail}`
      );

      if (feedbackData.feedback) {
        setFeedback(feedbackData.feedback.response);
      }
    } catch {
      // Keep the recommendations available if feedback cannot be loaded.
    }
  }

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        await loadSuggestions();
      } catch (err: unknown) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load workout suggestions'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, []);

  async function handleFeedbackSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!feedback) {
      setFeedbackMessage('Please select a feedback option.');
      return;
    }

    setSubmitting(true);
    setFeedbackMessage('');
    setError('');

    try {
      await getJson('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userEmail: USER_EMAIL,
          response: feedback,
        }),
      });

      await loadSuggestions();

      setFeedbackMessage(
        'Thank you! Your feedback has been saved and your recommendations updated.'
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save your feedback'
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p role="status">Loading workout suggestions...</p>;

  if (error && suggestions.length === 0) {
    return <p role="alert">Unable to load workout suggestions: {error}</p>;
  }

  return (
    <section className="card">
      <div className="card-body">
        <h2 className="h4">Workout Suggestions</h2>
        <p>Recommended workouts based on your fitness goal and feedback.</p>

        {error && <p role="alert">{error}</p>}

        {suggestions.length === 0 ? (
          <p>No workout suggestions are available yet.</p>
        ) : (
          <div className="row">
            {suggestions.map((workout, index) => (
              <div
                className="col-md-6 mb-3"
                key={`${workout.title ?? 'workout'}-${index}`}
              >
                <div className="card h-100">
                  <div className="card-body">
                    <h3 className="h5">{workout.title ?? 'Workout'}</h3>
                    <p>Focus: {workout.focus ?? 'Not specified'}</p>
                    <p>
                      Duration: {workout.minutes ?? 'Not specified'} minutes
                    </p>
                    <p>
                      Difficulty: {workout.difficulty ?? 'Not specified'}
                    </p>
                    {workout.reason && <p>{workout.reason}</p>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <hr />

        <h3 className="h5">How was your workout recommendation, Mona?</h3>
        <p>Your feedback helps us personalise your next workout.</p>

        <form onSubmit={handleFeedbackSubmit}>
          {feedbackOptions.map((option) => (
            <div className="form-check mb-2" key={option.value}>
              <input
                className="form-check-input"
                type="radio"
                name="workoutFeedback"
                id={option.value}
                value={option.value}
                checked={feedback === option.value}
                onChange={() => setFeedback(option.value)}
              />
              <label className="form-check-label" htmlFor={option.value}>
                {option.label}
              </label>
            </div>
          ))}

          <button
            type="submit"
            className="btn btn-primary mt-3"
            disabled={submitting || !feedback}
          >
            {submitting ? 'Saving feedback...' : 'Submit feedback'}
          </button>
        </form>

        {feedbackMessage && (
          <p className="mt-3" role="status">
            {feedbackMessage}
          </p>
        )}
      </div>
    </section>
  );
}