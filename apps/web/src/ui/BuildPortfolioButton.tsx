import { useState } from "react";
import { api, messageOf } from "../api/client.js";
import { useDashboard } from "../hooks/useDashboard.js";
import { ConfirmDialog } from "./ConfirmDialog.js";
import { Button } from "./Button.js";
import { useToast } from "./Toast.js";

export function BuildPortfolioButton({ label }: { label: string }) {
  const [asking, setAsking] = useState(false);
  const { data, refresh } = useDashboard();
  const toast = useToast();

  async function build() {
    try {
      const body = await api<{ url: string; projects: number; pullRequest: boolean }>(
        "/api/portfolio/build",
        { method: "POST" },
      );
      toast.success(
        body.pullRequest
          ? `Pull request opened for ${body.projects} projects.`
          : `Portfolio files written for ${body.projects} projects.`,
      );
      await refresh();
      window.open(body.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(messageOf(err, "Could not build the portfolio"));
    }
  }

  return (
    <>
      <Button onClick={() => setAsking(true)}>{label}</Button>
      <ConfirmDialog
        open={asking}
        title={
          data?.portfolioName
            ? `Open a pull request on ${data.portfolioName}?`
            : "Create a portfolio repository?"
        }
        confirmLabel={data?.portfolioName ? "Open pull request" : "Create repository"}
        danger={false}
        onClose={() => setAsking(false)}
        onConfirm={build}
      >
        {data?.portfolioName
          ? "It adds a page for up to 20 of your source repositories. Nothing goes live until you merge it."
          : "This creates a repository named portfolio on your GitHub, with a starter site and a page for up to 20 of your source repositories."}
      </ConfirmDialog>
    </>
  );
}
