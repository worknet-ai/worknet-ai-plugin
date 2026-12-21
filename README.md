# Worknet campaigns plugin

Build live in-app guides for your web app from Claude. A Worknet campaign is a guide that runs inside your product
and leads your users through a task: cards that point at the right button, checklists, short flows.

You describe the guide you want. Claude asks a few questions, looks at your app, designs the guide, builds it in
your Worknet account on a test widget, and checks it on your real site. Nothing changes on your site until you take
the guide live yourself in the Worknet admin app.

## Install

Install **Worknet Campaigns** from the Claude plugin directory. Then sign in to Worknet once: type `/mcp`, choose
`worknet`, and sign in with your Worknet account in the page that opens.

## Use it

Ask for the guide you want, in plain words:

> Build a guide that helps new users create their first project.

Claude takes it from there and tells you when it needs you: to answer a question, to turn the test widget on in your
browser, or to try the guide.

What it can work from:

- **A short interview.** It asks only what it cannot find out itself.
- **Your docs, notes or requirements.** Point it at files or paste text.
- **Your live app.** With a browser it can use, it opens the pages and finds the buttons and fields the guide points
  at.

When the guide works on your site, Claude asks for your approval and gives you the steps to take it live.

## What it needs

- **A Worknet account.**
- **A browser Claude can use,** to look at your app and test the guide: for example Claude in Chrome. The plugin
  does not bring one. Without it, Claude builds from what you describe, and you try the guide yourself.
- **The Worknet Assistant Chrome extension,** to see the test widget on your real site before anything is live. You
  add it to your own Chrome and enter the test widget's key, which Claude gives you.

## What it connects to

| Connection | What it is for |
|---|---|
| `worknet` | Your Worknet account (`https://gateway.worknet.ai/v2/admin-mcp`), signed in with OAuth in your browser. Claude reads what your account already has and creates the test widget and the guide there. |

## What it runs, downloads and sends

- **It runs nothing on your computer.** The plugin is instructions for Claude (its skills) and one connection. It
  has no scripts, no hooks and no local programs, and it downloads nothing.
- **What is sent to Worknet.** Only what Claude builds or reads in your Worknet account through the `worknet`
  connection: the guide's text, the page addresses and element selectors it points at, and the test widget's
  settings.
- **Your site is not changed.** The test widget shows only in a browser where you turned it on with the Worknet
  Assistant extension. Your real visitors see nothing until you go live in the Worknet admin app.
- **Working files.** Claude keeps the requirements, the design and the test results as files in a
  `worknet-campaigns/` folder in your project, on your computer.

## License

Free to install and use; see [LICENSE](LICENSE).
