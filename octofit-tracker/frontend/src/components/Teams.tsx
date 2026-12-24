import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Team = {
  _id: string;
  name: string;
  mascot: string;
  members?: string[];
};

type TeamResponse = {
  teams: Team[];
};

export default function Teams() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    getJson<TeamResponse>('/api/teams')
      .then((data) => {
        if (active) setTeams(data.teams);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load teams');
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
        <h2 className="h4">Teams</h2>
        <p>View teams and their members.</p>

        {loading ? (
          <p role="status">Loading teams...</p>
        ) : error ? (
          <p role="alert">Unable to load teams: {error}</p>
        ) : teams.length === 0 ? (
          <p>No teams have been created yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-striped">
              <thead>
                <tr>
                  <th>Team</th>
                  <th>Mascot</th>
                  <th>Members</th>
                </tr>
              </thead>
              <tbody>
                {teams.map((team) => (
                  <tr key={team._id ?? JSON.stringify(team)}>
                    <td>{team.name}</td>
                    <td>{team.mascot}</td>
                    <td>{team.members?.length ?? 0}</td>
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