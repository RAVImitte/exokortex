import { useCallback, useEffect, useState } from "react";
import { api, messageOf } from "../api/client.js";
import type { ProjectRow } from "../api/types.js";
import { Button, ButtonLink } from "../ui/Button.js";
import { EmptyState } from "../ui/EmptyState.js";
import { Frame } from "../ui/Film.js";
import { PageHeader } from "../ui/PageHeader.js";
import { SkeletonRows } from "../ui/Skeleton.js";

export function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectRow[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api<{ projects: ProjectRow[] }>("/api/projects")
      .then((body) => {
        setProjects(body.projects);
        setError("");
      })
      .catch((err: unknown) => setError(messageOf(err, "Could not load your projects")));
  }, []);

  useEffect(load, [load]);

  return (
    <>
      <PageHeader
        title="Projects"
        description="The projects you have approved. New changes are compared with this list."
      />
      {error ? (
        <div className="notice notice-danger" role="alert">
          <p>{error}</p>
          <Button size="sm" onClick={load}>
            Try again
          </Button>
        </div>
      ) : projects === null ? (
        <SkeletonRows />
      ) : projects.length === 0 ? (
        <EmptyState
          title="No projects yet"
          action={<ButtonLink to="/approvals">Open approvals</ButtonLink>}
        >
          Approve a new project and it is added here. Projects that were already on your portfolio
          before ExoKortex are not listed.
        </EmptyState>
      ) : (
        <ul className="card rows">
          {projects.map((project) => (
            <li key={project.id} className="row">
              <Frame name={project.slug} size="sm" />
              <div className="row-main">
                <h2 className="row-title">{project.name}</h2>
                <p>{project.description ?? "No description yet."}</p>
                {project.technologies.length > 0 ? (
                  <p className="muted">Built with {project.technologies.join(", ")}</p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
