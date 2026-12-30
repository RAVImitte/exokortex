import { describe, expect, it } from "vitest";
import {
  isSampleProfile,
  portfolioSeedFiles,
  projectFromSource,
  starterProfile,
} from "./portfolio-seed.js";
import { templateProjectContent } from "./portfolio.js";

const summary = (readme: string) =>
  projectFromSource({ name: "acme/x", url: "https://github.com/acme/x", readme }).description;

describe("portfolio seed", () => {
  it("reads a summary and stack from a repository", () => {
    const project = projectFromSource({
      name: "acme/ledger-api",
      url: "https://github.com/acme/ledger-api",
      readme: "# Ledger\n\nTracks approved repository changes.\n",
      packageJson: JSON.stringify({
        description: "Ignored when the readme has a paragraph.",
        dependencies: { hono: "1.0.0", react: "19.0.0" },
      }),
    });
    expect(project.slug).toBe("ledger-api");
    expect(project.name).toBe("ledger-api");
    expect(project.description).toBe("Tracks approved repository changes.");
    expect(project.technologies).toEqual(["Hono", "React"]);
    expect(project.sourceUrl).toBe("https://github.com/acme/ledger-api");
  });

  it("builds template files plus one project file per repository", () => {
    const files = portfolioSeedFiles({
      profile: starterProfile({ login: "acme" }),
      projects: [
        projectFromSource({
          name: "acme/ledger",
          url: "https://github.com/acme/ledger",
          readme: "A local record of approved changes.",
        }),
      ],
    });
    const paths = files.map((file) => file.path);
    expect(paths).toContain("exokortex.json");
    expect(paths).toContain("src/App.tsx");
    expect(paths).toContain("src/content/projects/ledger.json");
    expect(paths.some((path) => path.endsWith("/gate.json"))).toBe(false);
    const project = files.find((file) => file.path.endsWith("/ledger.json"));
    expect(project?.content).toContain('"sourceUrl": "https://github.com/acme/ledger"');
  });

  it("turns a readme into plain text", () => {
    expect(
      summary(
        '<div align="center">\n\n<h1>Zero Miles</h1>\n<p><em>An app for long-distance partners.</em></p>\n</div>',
      ),
    ).toBe("An app for long-distance partners.");
    expect(
      summary(
        '<div align="center">\n\n# Flow\n\n![logo](a.png)\n[![CI](b.svg)](c)\n\n</div>\n\nRuns **tasks** with [workers](x) and `queues`.\n- Fast\n- Small',
      ),
    ).toBe("Runs tasks with workers and queues.");
    expect(summary("Hangman\n=======\n\nGuess the snake_case word before time runs out!")).toBe(
      "Guess the snake_case word before time runs out!",
    );
  });

  it("skips generated readmes and shortens long ones", () => {
    expect(
      summary(
        "# Getting Started\n\nThis project was bootstrapped with [Create React App](https://x).\n\n## Scripts\n\nIn the project directory, you can run:",
      ),
    ).toBeNull();
    const long = summary(
      `${"A first sentence that says enough to stand on its own here. "}${"word ".repeat(90)}`,
    );
    expect(long).toBe("A first sentence that says enough to stand on its own here.");
    expect(summary("word ".repeat(90))!.length).toBeLessThanOrEqual(281);
  });

  it("uses what GitHub reports and never guesses a technology", () => {
    const java = projectFromSource({
      name: "acme/flow",
      url: "https://github.com/acme/flow",
      description: "Runs tasks.",
      language: "Java",
      readme: "Something else entirely in the readme.",
    });
    expect(java).toMatchObject({ description: "Runs tasks.", technologies: ["Java"] });
    const unknown = projectFromSource({ name: "acme/none", url: "https://github.com/acme/none" });
    expect(unknown.technologies).toEqual([]);
    expect(JSON.parse(templateProjectContent(unknown, null))).toMatchObject({ stack: [] });
    const react = projectFromSource({
      name: "acme/bank",
      url: "https://github.com/acme/bank",
      packageJson: JSON.stringify({
        dependencies: { "@testing-library/react": "1", react: "19", "web-vitals": "1" },
      }),
    });
    expect(react.technologies).toEqual(["React"]);
  });

  it("puts the owner in the starter instead of the sample person", () => {
    const profile = starterProfile({
      login: "sam",
      name: 'Sam <b>"$&" O',
      website: "sam.dev",
      bio: "Builds\n things",
    });
    const files = portfolioSeedFiles({ projects: [], profile });
    for (const file of files) expect(file.content).not.toMatch(/Avery|example\.com/);
    const html = files.find((file) => file.path === "index.html")!.content;
    expect(html).toContain("<title>Sam &lt;b&gt;&quot;$&amp;&quot; O</title>");
    const saved = files.find((file) => file.path === "src/data/profile.json")!.content;
    expect(JSON.parse(saved)).toEqual({
      name: 'Sam <b>"$&" O',
      role: "",
      bio: "Builds things",
      location: "",
      email: "",
      links: [
        { label: "GitHub", href: "https://github.com/sam" },
        { label: "Website", href: "https://sam.dev/" },
      ],
    });
    expect(isSampleProfile(saved)).toBe(false);
    expect(starterProfile({ login: "sam", website: "javascript:alert(1)" }).links).toHaveLength(1);
    expect(starterProfile({ login: "sam" }).name).toBe("sam");
  });
});
