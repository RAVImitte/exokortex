# User guide

ExoKortex keeps your portfolio website up to date for you. You keep working on your projects. ExoKortex notices what changed, writes a short explanation, asks you before anything new goes on your portfolio, and then opens a pull request with the update. You merge it, and your site updates the way it always does.

You stay in control. ExoKortex never merges, never deploys, and never posts anything without your approval.

Open it at [https://exokortex.exokortex.workers.dev/](https://exokortex.exokortex.workers.dev/).

## What you need

- A GitHub account with your portfolio website in a repository. The site should read its project list from a data file, such as `projects.json` or a Markdown folder.
- An API key for an AI model that speaks the OpenAI format. OpenAI, Claude, OpenRouter, and Groq all work. A Claude key comes from the Claude Console and is billed there. You pay that provider directly. ExoKortex does not charge for AI use.
- Optional: Hugging Face, Kaggle, or Google Colab accounts, if some of your work lives there.

## First-time setup

Home shows a checklist with four steps. It goes away when all four are done.

### 1. Connect where your work lives

Open **Connections**.

- **GitHub**: choose Connect and pick the repositories ExoKortex may see. Include your portfolio repository.
- **Hugging Face**: paste a read token from your Hugging Face settings.
- **Kaggle**: paste your Kaggle API token.
- **Google Colab**: choose Connect and sign in with Google.

Your repositories appear on the **Repositories** page. Tokens are stored encrypted and are never shown again.

### 2. Add your AI key

Open **AI keys**.

1. Pick your provider. If yours is not listed, choose Other and paste its base URL.
2. Paste your API key.
3. Type the model name, for example `gpt-4o-mini`.
4. Choose **Save and test**. A green result means it works.

The page lists every key you have saved with its model, the date, and a short hint such as `sk-…a1b2`. The full key is never shown again and is never sent to the AI itself.

You can save up to 10 keys. One is marked **In use**, and that is the one ExoKortex calls. Choose **Use this key** to switch, **Edit** to change the model or replace the key, or **Delete** to remove it. If you delete the key in use, the newest one left takes over. If you point a saved key at a different web address, you have to paste the key again.

### 3. Pick your portfolio

Open **Repositories** and find your portfolio repository. Set its role to **Portfolio**. If your site deploys from a branch other than the default one, type that branch name next to it.

Set anything you do not want watched, such as forks or old experiments, to **Ignore**. Everything else stays on **Watch**.

### 4. Run your first scan

On Repositories, choose **Scan now**. The first scan only takes a snapshot of where each project is today, so nothing shows up in Activity yet. That is expected.

After that, ExoKortex scans on a schedule. Weekly is the default. A push to GitHub also triggers a scan of that repository straight away.

## Everyday use

### When something changes

You keep working as usual. On the next scan:

1. ExoKortex sees that a project changed.
2. It reads the change and writes a short summary. You can read these on **Activity**.
3. It decides whether your portfolio needs an update. Small things like typo fixes are ignored.
4. If a project is new, or an existing one changed in a way worth showing, it asks you.

You get an email when something is waiting, if email is set up. The sidebar shows a number next to **Approvals**.

### Approving

Open **Approvals**. Each card shows the repository, what changed, the files it looked at, why it was suggested, and the text your portfolio would get. For a project that is already there, you see the old and new text side by side.

- **Approve** if it looks right.
- **Reject** if it does not. Nothing happens to your portfolio.

When you have answered everything, ExoKortex opens one pull request on your portfolio repository with all the approved changes. The link appears on the card. Open it, check it, and merge it. Your site deploys the way it always does.

If the pull request step fails, the card says why and offers **Try again**.

### Other pages

- **Home**: the one thing to do next, the latest changes, and how far the latest scan got.
- **Activity**: every change ExoKortex has seen and what became of it. **Read it anyway** on a skipped change makes your model read it properly. **Look again** on a change that was left out asks again whether your portfolio should change. Switch to **Scans** to see each scan, how far it got, and why it stopped if it failed.
- **Projects**: the projects ExoKortex knows are on your portfolio.
- **Settings**: how often to scan, your timezone, light or dark theme, and account deletion.

## Changing your mind

- **Stop watching one repository**: set it to Ignore on Repositories.
- **Disconnect an account**: Connections, then Disconnect on that account. The stored token is wiped and its repositories leave the list. Connect the same account again and they come back with the choices you made.
- **Delete everything**: Settings, then Delete account data. Type `delete` to confirm. This removes your repositories, connections, approvals, and settings from ExoKortex. It does not touch anything on GitHub or your other accounts.

## Common questions

**Nothing shows up in Activity after my first scan.**
That is normal. The first scan is a snapshot. Make a change in a project, then scan again.

**A change was ignored but I wanted it on my portfolio.**
Open Activity and choose **Read it anyway** on that change. When it finishes, choose **Look again**.

**The key test fails.**
Check the base URL, the model name, and that your key has credit. Some providers need the full path ending in `/v1`.

**Can ExoKortex break my site?**
It can only open a pull request. Nothing reaches your site until you merge, and your own CI still runs first.

**Does ExoKortex see my keys or send them to the AI?**
Keys are stored encrypted and are only used by the server to call the service they belong to. The AI only sees the content of your projects.
