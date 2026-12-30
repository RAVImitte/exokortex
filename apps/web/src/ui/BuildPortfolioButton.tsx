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
      const body = await api<{
        url: string;
        projects: number;
        leftOut: number;
        pullRequest: boolean;
      }>("/api/portfolio/build", { method: "POST" });
      const count = `${body.projects} ${body.projects === 1 ? "project" : "projects"}`;
      toast.success(
        `${body.pullRequest ? `Pull request opened for ${count}.` : `Portfolio files written for ${count}.`}${
          body.leftOut > 0 ? ` ${body.leftOut} left out.` : ""
        }`,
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
          ? "It adds a page for up to 20 public GitHub repositories you watch. Private ones are left out. Nothing goes live until you merge it."
          : "This creates a public repository named portfolio on your GitHub, with a starter site and a page for up to 20 public GitHub repositories you watch. Private ones are left out."}
      </ConfirmDialog>
    </>
  );
}
