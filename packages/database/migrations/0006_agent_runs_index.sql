-- Approvals and activity read the latest agent output for each change.
CREATE INDEX agent_runs_change_idx ON agent_runs (change_event_id, agent_name, completed_at);
