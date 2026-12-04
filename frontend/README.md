# Glass & Iron: the new version

This folder holds the new version of the Glass & Iron workstation. It is being rebuilt with modern web tools, and it gives the same figures as the original app.

This guide gets it running on your computer. You don't need to know how to program. You will type a few commands into a window called the **terminal**; each one is given exactly below. Copy it, paste it, and press **Enter**.

The first time takes about 15 minutes. After that, starting the app takes a few seconds.

> **What is in this version so far:** the design criteria, the core and windings, and the analysis (frequency response, magnetics, parasitics, losses and heat), in English and Spanish, with light and dark themes. The tube-stage tabs, the core drawing, optimization, saved sessions and SPICE are still to come.

---

## What you need

| What | Why | Cost |
|---|---|---|
| A Mac, Windows or Linux computer | | |
| An internet connection | only for the first setup | |
| About 1 GB of free disk space | for the tools the app is built with | |
| **Node.js**, version 24 | the engine that runs the app on your computer | free |
| **pnpm** | the tool that downloads the parts the app needs | free |
| A web browser | Chrome, Edge, Firefox or Safari | free |

You install Node.js and pnpm once. The steps below show how.

---

## Step 1: open a terminal

The terminal is a window where you type commands instead of clicking.

- **Windows:** press the **Windows key**, type `Terminal` (or `PowerShell` on older Windows), and press Enter.
- **Mac:** press **Cmd + Space**, type `Terminal`, and press Enter.

Keep this window open. You will use it in all the steps below.

> **Tip:** to paste into the terminal, use **Ctrl + V** on Windows (or right-click), and **Cmd + V** on a Mac.

---

## Step 2: install Node.js 24

1. Go to **https://nodejs.org/en/download**.
2. Choose version **24** (marked **LTS**) and your system, and download the **installer** (`.msi` on Windows, `.pkg` on a Mac).
3. Open the file you downloaded and click **Next** / **Continue** through the installer, keeping the suggested options.
4. **Close the terminal and open a new one** (Step 1), so it sees the new install.
5. Check that it worked:

   ```bash
   node --version
   ```

   It should print something that starts with `v24`, for example `v24.15.0`. If it prints a lower number, such as `v20`, install version 24 as above.

> **If you already use nvm** (a tool for switching between Node.js versions), skip the installer. Run `nvm install` and then `nvm use` inside the `frontend` folder (Step 5); the folder says which version it needs.

---

## Step 3: install pnpm

In the terminal, run:

```bash
npm install -g pnpm
```

Then check it:

```bash
pnpm --version
```

It should print a version number. Any number is fine: pnpm switches to the version this project needs on its own.

> **On a Mac, if you see `EACCES` or `permission denied`:** run `sudo npm install -g pnpm` instead. It asks for your Mac's login password. Nothing appears on screen while you type the password; that is normal. Press Enter when you're done.

---

## Step 4: get the code

You only need to do this once. Pick **one** of these:

- **Without any extra tools:** on the project's GitHub page, click the green **Code** button, then **Download ZIP**. Unzip the file somewhere easy to find, such as your **Documents** folder.
- **If you have Git:** `git clone` the project, as you would any other.

Either way, you end up with a folder called `glass-and-iron` (it may be `glass-and-iron-main` if you downloaded the ZIP). This `frontend` folder is inside it.

---

## Step 5: go to the `frontend` folder in the terminal

The terminal works inside one folder at a time. Type `cd` and a space, **but don't press Enter yet**:

```bash
cd 
```

Now **drag the `frontend` folder** from your file browser (File Explorer or Finder) into the terminal window. Its full location is typed in for you. Press **Enter**.

To check you are in the right place, run:

```bash
pnpm pkg get name
```

It should print `"frontend"`. If it prints an error or another name, you are in a different folder: do this step again, dragging the `frontend` folder itself.

---

## Step 6: download the app's parts (first time only)

```bash
pnpm install
```

This downloads everything the app is built from. It takes a minute or two and prints a lot of text; that's normal. It's finished when you can type in the terminal again.

You only need to do this again after you get a newer copy of the code (see "Getting updates" below).

---

## Step 7: start the app

```bash
pnpm dev
```

After a few seconds it prints a line like:

```
- Local:   http://localhost:3000
```

Open **http://localhost:3000** in your web browser. The workstation opens with the classic 6V6GT push-pull design, and every number updates as you type.

- **Leave the terminal open** while you use the app: the terminal is what runs it.
- **To stop the app,** click in the terminal and press **Ctrl + C**.

---

## Every time after the first

1. Open a terminal (Step 1).
2. Go to the `frontend` folder (Step 5).
3. Run `pnpm dev` and open **http://localhost:3000** (Step 7).

---

## Where your designs are kept

Your designs and settings (language, theme, open and closed cards) are saved **in your web browser, on this computer**, as you work. There is no account and nothing is sent anywhere.

- They stay there when you close the browser or restart the computer.
- They are **not** shared between browsers (Chrome and Edge each keep their own), or between computers.
- **Clearing your browser's data** (cookies and site data) for `localhost` deletes them.

---

## Getting updates

When there is a newer version of the code:

1. Get the new copy: download the ZIP again and replace the old folder, or run `git pull` if you used Git.
2. In the `frontend` folder, run `pnpm install` once.
3. Start the app as usual with `pnpm dev`.

---

## Checking that everything works (optional)

The project has automatic checks that compare its results with the original app. To run them:

```bash
pnpm test:run
```

It takes a few seconds. At the end, it should say that all tests **passed**, with nothing **failed**.

---

## If something goes wrong

| What you see | What to do |
|---|---|
| `command not found` or `is not recognized` after installing Node.js or pnpm | Close the terminal, open a new one, and try again. If it still happens, run the installer again. |
| `Unsupported engine` or a message about the Node version | Your Node.js is too old. Install version 24 (Step 2). |
| `No such file or directory` / `cannot find path` | You are not in the `frontend` folder. Do Step 5 again. |
| `ERR_PNPM_NO_PKG_MANIFEST` or `No package.json found` | Same as above: you are in the wrong folder. Make sure it's `frontend`, not the folder above it. |
| `Another next dev server is already running` | The app is already running in another terminal window. Use that one: open the address it prints (usually **http://localhost:3000**). |
| `Port 3000 is in use … using available port 3001 instead` | Another program uses the usual address, so the app picked a different one. Open the address it prints, such as **http://localhost:3001**. |
| The page is blank or shows an error | Look at the terminal for a red message. Refresh the browser page. If it persists, stop the app (Ctrl + C), run `pnpm install`, then `pnpm dev` again. |
| The browser says **"This site can't be reached"** | The app isn't running. Start it with `pnpm dev` and keep the terminal open. |

If none of these help, copy the full text from the terminal and send it to whoever shared the project with you. It almost always says what went wrong.

---

## About

Glass & Iron is by Leandro Cargnelutti (leandrocarg92pr@gmail.com), licensed [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/): free for non-commercial use, no derivatives. Built with the help of Claude (Anthropic).
