import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Activity = {
  _id: string;
  user?: { name?: string } | string;
  team?: { name?: string } | string;
  type: string;
  minutes: number;
  points: number;
  occurredAt?: string;
};

type ActivityResponse = {
  activities: Activity[];
};

function getName(value: Activity['user'] | Activity['team']): string {
  if (typeof value === 'string') return 'Not available';
  return value?.name ?? 'Not available';
}

export default function Activities() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    getJson<ActivityResponse>('/api/activities')
      .then((data) => {
        if (active) setActivities(data.activities);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load activities');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="card">
      <div className="card-body">
        <h2 className="h4">Activities</h2>
        <p>Track student activity minutes and points.</p>

        {loading ? (
          <p role="status">Loading activities...</p>
        ) : error ? (
          <p role="alert">Unable to load activities: {error}</p>
        ) : activities.length === 0 ? (
          <p>No activities have been recorded yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-striped">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Team</th>
                  <th>Activity</th>
                  <th>Minutes</th>
                  <th>Points</th>
                </tr>
              </thead>
              <tbody>
                {activities.map((activity) => (
                  <tr key={activity._id ?? JSON.stringify(activity)}>
                    <td>{getName(activity.user)}</td>
                    <td>{getName(activity.team)}</td>
                    <td>{activity.type}</td>
                    <td>{activity.minutes}</td>
                    <td>{activity.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
