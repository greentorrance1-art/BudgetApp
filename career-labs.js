// career-labs.js — Stage 2: step-by-step lab guides for a 2022 MacBook Air (Apple M2, 8GB RAM). Free tools only.
// Wrap commands in backticks and they display as code. Steps are numbered by position and saved when checked.
(() => {
const D = window.CDATA; if (!D) return;
D.labs = [
{ id: 'lab1', t: 'Lab 1: Windows Enterprise Support', time: '6 to 8 hours', due: '2026-12-15',
  goal: 'Build a Windows 11 virtual machine on your Mac, break it on purpose six ways, and fix each one the way a help desk does. You finish with a GitHub write-up you can show employers.',
  why: 'Most help desk postings list Windows 10/11 troubleshooting, DNS and DHCP basics, and PowerShell. This lab gives you real examples to talk about in interviews.',
  soft: ['UTM (free, from the UTM website)', 'Windows 11 Arm64 ISO from Microsoft', 'A free GitHub account', 'About 80 GB of free disk space and 4 GB of RAM for the VM'],
  links: [['UTM for Mac (download from the website)', 'https://mac.getutm.app/'], ['Windows 11 Arm64 ISO (Microsoft)', 'https://www.microsoft.com/software-download/windows11arm64'], ['GitHub', 'https://github.com/'], ['Microsoft PowerShell documentation', 'https://learn.microsoft.com/powershell/']],
  notes: ['Download UTM from its website. The App Store listing is a paid copy you do not need.', 'Microsoft says the Arm64 ISO is a multi-edition image that uses a product key to pick the edition, and the download link lasts 24 hours. Choose Windows 11 Pro. Without a key you can still install and learn; some personalization is limited until activated.', 'Your Mac has 8GB of RAM. Run only this VM, with 4GB, and quit other big apps (Chrome tabs, Docker) while it runs.'],
  sections: [
    { h: 'Part A: Get the tools (about 45 minutes)', s: [
      'Make sure you have at least 80 GB free: Apple menu, System Settings, General, Storage.',
      'Download UTM from the UTM website (not the App Store). Open the downloaded file and drag UTM into Applications.',
      'Open Microsoft\'s "Download Windows 11 for Arm-based PCs" page. Under the disk image (ISO) option choose Windows 11 Arm64, pick English, and download it (about 5 GB). Start the download right away because the link expires after 24 hours.',
      'Create a free GitHub account at github.com if you do not have one. Use a professional username.'] },
    { h: 'Part B: Create the virtual machine (about 1 hour)', s: [
      'Open UTM, click Create a New Virtual Machine, choose Virtualize, then Windows.',
      'Set Memory to 4096 MB and CPU cores to 2 (or the default if it is 2 to 4). Do not give it more than 4 GB.',
      'Tick "Install Windows 10 or higher" and "Install drivers and SPICE tools" if the wizard shows them. Choose your Windows 11 Arm64 ISO as the boot image.',
      'Set the disk size to 64 GB. Name the VM "Win11-Lab". Save it and start it.',
      'When you see "Press any key to boot from CD or DVD", click inside the window and press a key right away. If you miss it and land in a blue UEFI screen, choose Boot Manager and pick the DVD.',
      'In Windows Setup choose Install now. When asked for a product key choose "I don\'t have a product key". Choose Windows 11 Pro. Choose Custom install and select the empty disk.',
      'After it restarts, finish setup. A free personal Microsoft account works. If setup behaves differently on your build, use whichever sign-in option it offers.',
      'Once on the desktop, open the drive for SPICE guest tools (UTM mounts it) and run the installer so copy/paste and screen resizing work. Restart the VM.',
      'Run Windows Update (Settings, Windows Update) until it says you are up to date. Then shut the VM down.',
      'In UTM, right-click the VM and choose Clone. Name the clone "Win11-Lab-Clean". This is your undo button. Do all the break-and-fix work in "Win11-Lab", not the clean copy.'] },
    { h: 'Part C: Six troubleshooting cases (about 3 hours)', s: [
      'Case 1, DNS failure. Open Settings, Network and internet, your adapter, DNS server assignment, set it to manual and type the bad address 10.255.255.1. Open a browser: sites should fail. In PowerShell run `ipconfig /all`, `nslookup google.com`, and `ping 8.8.8.8` (works) versus `ping google.com` (fails). Fix it by setting DNS back to automatic, then run `ipconfig /flushdns`. Screenshot each step.',
      'Case 2, DHCP and a wrong IP address. Set the adapter to a manual IP: 192.168.99.10, mask 255.255.255.0, no gateway. Confirm you lost internet with `ipconfig`. Fix by switching back to automatic, then run `ipconfig /release` and `ipconfig /renew`. Write down what an address starting with 169.254 means.',
      'Case 3, slow computer. In PowerShell run `while ($true) { 1+1 }` to create a CPU hog and leave it running. Open Task Manager, find the process using CPU, and note its name. In a second PowerShell window run `Get-Process | Sort-Object CPU -Descending | Select-Object -First 5`. End the task and confirm the CPU drops.',
      'Case 4, locked-out user. As the administrator open PowerShell and run `net accounts /lockoutthreshold:3`. Create a test user with `New-LocalUser -Name \'labuser\' -Password (Read-Host -AsSecureString \'Password\')`. Sign in as labuser with a wrong password 3 times until it locks. Sign back in as administrator, press Win+R, type `lusrmgr.msc`, open labuser, and clear "Account is locked out". Then run `net accounts /lockoutthreshold:0` to undo the policy. Windows 11 Pro is required for lusrmgr.msc.',
      'Case 5, corrupted system files and updates. Run `sfc /scannow` and write down the result. Then run `DISM /Online /Cleanup-Image /RestoreHealth`. Open Event Viewer, Windows Logs, System, and find one Warning or Error. Note its Event ID and source.',
      'Case 6, device problem. Open Device Manager, right-click the network adapter, and choose Disable device. Confirm you lost the network. Re-enable it and confirm it comes back. Note the steps to roll back a driver (Properties, Driver tab).'] },
    { h: 'Part D: PowerShell practice (about 45 minutes)', s: [
      'Run `Get-Help Get-Service -Examples` and read two examples out loud so you can explain them.',
      'Run `Get-Service | Where-Object Status -eq Running | Select-Object -First 10` and explain what each part does.',
      'Restart a service safely: `Restart-Service -Name Spooler` (the print spooler). Check it with `Get-Service Spooler`.',
      'Run `Get-WinEvent -LogName System -MaxEvents 10` and `Test-NetConnection google.com -Port 443`. Write one sentence on what each command tells a technician.',
      'Run `Get-ComputerInfo | Select-Object WindowsProductName, OsVersion, CsTotalPhysicalMemory` and paste the result in your notes.'] },
    { h: 'Part E: Publish it (about 1 hour)', s: [
      'On github.com create a new public repository named `windows-support-lab`. Tick "Add a README".',
      'Take screenshots on the Mac with Command+Shift+4 while the VM window is open. Name them case1-dns.png, case2-dhcp.png, and so on.',
      'Edit the README. For each of the 6 cases write these headings: Symptom, What I checked, Root cause, Fix, How I confirmed it, How to prevent it.',
      'Upload your screenshots (Add file, Upload files). Link them in the README. Never include real passwords, real names, or personal data.',
      'Add a short intro at the top: what the lab is, the tools used (UTM, Windows 11 Arm, PowerShell), and the skills shown.',
      'Add the repository link to the box below, and add the resume bullet to your resume.'] }
  ],
  tips: ['If the VM is slow, close every other app and shut down the Mac\'s extra browser tabs. Do not increase the VM RAM past 4 GB.', 'If the Windows screen is tiny after setup, the SPICE guest tools are not installed yet. Install them and restart.', 'If something breaks badly, delete the VM and clone "Win11-Lab-Clean" again. That is why you made it.'],
  out: ['GitHub repository "windows-support-lab" with 6 documented cases and screenshots', 'Notes on 5 PowerShell commands you can explain'],
  resume: 'Built a Windows 11 virtual lab and documented 6 help desk troubleshooting cases (DNS, DHCP, performance, account lockout, system file repair, device drivers) with PowerShell and published the write-ups on GitHub.' },

{ id: 'lab2', t: 'Lab 2: Identity and Access Management', time: '5 to 7 hours', due: '2026-12-20',
  goal: 'Practice the core identity admin tasks: create users, groups, and permissions, require MFA, and handle a new hire, a department move, and a departure. Done with free tools.',
  why: 'Account creation, group access, MFA, and offboarding are daily work in IT support and the base of identity engineering. The skills transfer directly to Microsoft Entra ID and Active Directory.',
  soft: ['Your Windows VM from Lab 1', 'Docker Desktop (free for personal use) to run Keycloak, a free open-source identity system', 'A phone authenticator app (free)'],
  links: [['Keycloak: getting started with Docker', 'https://www.keycloak.org/getting-started/getting-started-docker'], ['Docker Desktop for Mac (Apple silicon)', 'https://www.docker.com/products/docker-desktop/'], ['Keycloak test app', 'https://www.keycloak.org/app/']],
  notes: ['Free-path decision: a new Microsoft Entra ID tenant needs a credit card on file, and Microsoft\'s own page says one is required even though it is not charged. You said no cards or billing, so this lab does not use Entra. A free Microsoft 365 developer sandbox is also limited to eligible accounts.', 'Active Directory needs Windows Server. Microsoft\'s evaluation center lists x64 ISO and VHD downloads, and the Arm build people use on Apple silicon comes from unofficial sources. Not recommended on an 8GB Mac.', 'So you practice the same ideas with Windows local accounts and Keycloak. In interviews say honestly: "I practiced the identity concepts in a free lab, and the same ideas map to Entra ID and Active Directory."', 'Memory: do Part A with the Windows VM running, then shut it down completely before Part B. Do not run both at once. In Docker Desktop settings, limit memory to 2 GB.'],
  sections: [
    { h: 'Part A: Windows accounts, groups, and permissions (about 2 hours)', s: [
      'Start "Win11-Lab". Open PowerShell as administrator (right-click Start, Terminal (Admin)).',
      'Create three users: `New-LocalUser -Name \'jsmith\' -FullName \'Jane Smith\' -Password (Read-Host -AsSecureString \'Password\')`. Repeat for \'mlee\' and \'tdavis\'. Use throwaway passwords you will not reuse.',
      'Create two groups: `New-LocalGroup -Name \'FinanceLab\'` and `New-LocalGroup -Name \'HelpdeskLab\'`.',
      'Add members: `Add-LocalGroupMember -Group \'FinanceLab\' -Member \'jsmith\'` and `Add-LocalGroupMember -Group \'HelpdeskLab\' -Member \'mlee\'`.',
      'Make a shared folder: `New-Item -ItemType Directory -Path C:\\LabShare\\Finance -Force`.',
      'Lock it to the right people: `icacls C:\\LabShare\\Finance /inheritance:r /grant \'Administrators:(OI)(CI)F\' \'FinanceLab:(OI)(CI)M\'`. This gives Administrators full control and FinanceLab modify rights, and removes everyone else.',
      'Test it. Sign in as jsmith and open the folder (works). Sign in as mlee and try to open it (blocked). Screenshot both results.',
      'Moving a user: remove jsmith from FinanceLab and add to HelpdeskLab with `Remove-LocalGroupMember` and `Add-LocalGroupMember`. Test that jsmith lost access.',
      'Leaving a user: `Disable-LocalUser -Name \'tdavis\'`. Try to sign in as tdavis and screenshot the message. Then explain why you disable first instead of deleting right away.',
      'Open `secpol.msc`, go to Account Policies, Password Policy. Set minimum length to 12. Under Account Lockout Policy set a threshold of 5. Screenshot the settings.',
      'Shut the Windows VM down completely before Part B.'] },
    { h: 'Part B: Keycloak, a free identity system (about 2.5 hours)', s: [
      'Install Docker Desktop for Apple silicon from the Docker website. Open it and accept the personal-use agreement. In Settings, Resources, limit memory to 2 GB.',
      'Open Terminal and run: `docker run -p 127.0.0.1:8080:8080 -e KC_BOOTSTRAP_ADMIN_USERNAME=admin -e KC_BOOTSTRAP_ADMIN_PASSWORD=admin quay.io/keycloak/keycloak:26.7.5 start-dev`. Check keycloak.org Getting Started for the current version number if that one fails. Leave the Terminal window open.',
      'Open http://localhost:8080 in your browser and sign in with admin and admin. This is the admin console. It is a lab only: never use admin/admin anywhere real.',
      'Create a realm named `myrealm`. A realm in Keycloak is the same idea as a tenant in Microsoft\'s identity system.',
      'Create three groups: Finance, Helpdesk, IT-Admins.',
      'Create three users with realistic fake names. Give each a temporary password and turn on "Temporary" so they must change it at first sign-in.',
      'Add users to groups: one to Finance, one to Helpdesk, one to IT-Admins.',
      'Create two roles under Realm roles (for example `read-reports` and `reset-passwords`). Map each role to a group so members inherit it.',
      'Set a password policy: Authentication, Policies, Password policy. Add a minimum length of 12.',
      'Turn on brute force protection: Realm settings, Security defenses, Brute force detection. Fail a sign-in several times as a test user and watch the account lock. Then unlock it from the admin console.',
      'Require MFA for one user: open the user, add the required action "Configure OTP". Install a free authenticator app on your phone. Sign in at http://localhost:8080/realms/myrealm/account as that user and scan the QR code.',
      'Run the full lifecycle. Joiner: create a new user and put them in the right group. Mover: change a user\'s group and check their roles changed. Leaver: disable a user and prove they cannot sign in. Screenshot each.',
      'Optional single sign-on test: create a client named `myclient` with redirect URI `https://www.keycloak.org/app/*` and web origin `https://www.keycloak.org`. Then open https://www.keycloak.org/app/ and sign in with one of your users.',
      'When finished, press Control+C in Terminal to stop Keycloak and quit Docker Desktop to free memory.'] },
    { h: 'Part C: Document and map it (about 1.5 hours)', s: [
      'Create a GitHub repository named `identity-access-lab` with a README.',
      'Write an access matrix: a table of users, groups, roles, and what each can reach. Add it to the README.',
      'Write a one-page Joiner, Mover, Leaver process: the steps, who approves, and what you check at each stage.',
      'Add a "How this maps to Entra ID and Active Directory" table: realm = tenant, user = user, group = group, role = role, required action OTP = MFA registration, brute force detection = account lockout, authentication policies = conditional access ideas, client = enterprise application.',
      'Add screenshots. Never include real passwords, QR codes, or personal information.',
      'Paste the repository link in the box below and add the resume bullet.'] }
  ],
  tips: ['If Docker will not start, restart the Mac and open Docker first with nothing else running.', 'If port 8080 is busy, change the first number in the command, for example `-p 127.0.0.1:8081:8080`, and use that port in the browser.', 'Anything you create in Keycloak start-dev can be lost when the container is removed. That is fine for a lab. Screenshot as you go.'],
  out: ['GitHub repository "identity-access-lab" with access matrix and Joiner, Mover, Leaver process', 'Screenshots of group access tests, MFA setup, and account lockout', 'Entra ID and Active Directory comparison table'],
  resume: 'Built a hands-on identity and access management lab (Windows local accounts and Keycloak): created users, groups, roles, and MFA, enforced password and lockout policies, and documented joiner, mover, and leaver workflows on GitHub.' },

{ id: 'lab3', t: 'Lab 3: Corporate Help Desk', time: '5 to 6 hours', due: '2026-12-23',
  goal: 'Work ten realistic incidents from ticket to resolution in a real help desk tool, including remote support practice and escalation notes.',
  why: 'Ticketing, clear communication, and knowing when to escalate are the daily core of the job. Employers want proof you can document well.',
  soft: ['Jira Service Management Free plan (free for 3 agents, unlimited customers, 2 GB storage)', 'Your Windows VM from Lab 1', 'Google Meet or Zoom free screen sharing for remote support practice'],
  links: [['Jira Service Management pricing and Free plan', 'https://www.atlassian.com/software/jira/service-management/pricing'], ['GitHub', 'https://github.com/']],
  notes: ['Pick the Free plan and do not enter a credit card. Atlassian says you get free forever for 3 agents; you are the only agent. If you ever exceed the free limit it starts a 7-day trial of a paid plan that needs no payment information, so never add anyone else as an agent.', 'The Jira free plan\'s features change over time. If a feature below is not on the free plan, do it by writing it in the ticket description instead. The skills are the same.', 'Write a knowledge base article in your GitHub repository as a markdown file instead of a paid tool.'],
  sections: [
    { h: 'Part A: Set up the help desk (about 1 hour)', s: [
      'Go to the Jira Service Management page, choose Free, and sign up with your email. Choose the IT service management template when asked.',
      'Create a project named "Lab Help Desk". Do not enter any payment information at any step.',
      'Open the project settings and find Request types. Make sure you have at least: Get IT help, Request a new account, Report a system problem.',
      'Open the customer portal link and submit one test ticket as a "customer". Then open it from the agent side.',
      'Learn the ticket fields: summary, description, priority, status, assignee, internal comment versus public reply.'] },
    { h: 'Part B: Work ten incidents (about 3 hours)', s: [
      'Ticket 1, password reset: A user says they are locked out of their account. Verify identity first (employee ID and manager name on a script), reset, and require a change at next sign-in. Priority: Medium.',
      'Ticket 2, cannot reach websites: Use your Lab 1 DNS case. Ask clarifying questions, run `ipconfig /all` and `nslookup`, fix, confirm. Priority: High.',
      'Ticket 3, slow laptop: Use your Lab 1 CPU case. Find the cause, close the process, and give prevention advice. Priority: Medium.',
      'Ticket 4, email not syncing on a phone: Write the troubleshooting steps you would take (connectivity, password changed recently, remove and re-add account, check service status). Priority: Medium.',
      'Ticket 5, printer offline: Check the printer queue, restart the Print Spooler, check network connection and default printer. Priority: Low.',
      'Ticket 6, suspected phishing: A user clicked a link. Isolate the device, reset the password, gather the email details, and escalate to security. Priority: High. Practice not blaming the user.',
      'Ticket 7, new hire onboarding: Create account, add to the right groups, assign a laptop, confirm MFA. Use a checklist in the ticket. Priority: Medium.',
      'Ticket 8, employee departure: Disable accounts, remove access, collect equipment, preserve data per policy, record the time done. Priority: High.',
      'Ticket 9, software request: Check approval, license, and security risk before installing. Priority: Low.',
      'Ticket 10, shared folder access request: Confirm the business reason, get the manager\'s approval, grant the least access needed. Priority: Low.',
      'For each ticket fill in: impact, urgency, priority, steps taken, root cause, resolution, and a closing message to the user in plain English.'] },
    { h: 'Part C: Remote support and escalation (about 1 hour)', s: [
      'Practice remote support with a friend or Jewell as the "user": share screen on Google Meet or Zoom. Follow this script: greet, verify identity, ask permission before taking control or viewing the screen, explain what you are about to do, fix it, confirm it works, close the session.',
      'Write 3 escalation notes in the tickets (tickets 6, 8, and one more). Use this format: what the user reported, what you already tried, what you observed, business impact, what you need from the next team.',
      'Write a 5-line summary of when to escalate: a security risk, a wide outage, a problem outside your access, a deadline about to be missed, or something you cannot fix after a reasonable time.'] },
    { h: 'Part D: Publish it (about 1 hour)', s: [
      'Create a GitHub repository named `help-desk-lab`. Add a README with a table of the 10 tickets: number, problem, priority, outcome.',
      'Add a folder with 3 knowledge base articles as markdown files (for example "How to reset a locked account", "How to fix a DNS problem", "How to report phishing"). Each has: problem, steps, when to escalate.',
      'Add 3 escalation notes. Remove any real personal information.',
      'Paste the repository link in the box below and add the resume bullet.'] }
  ],
  tips: ['Write tickets as if a stranger will read them a year from now.', 'Always reply to the user in plain language. No jargon without a short explanation.', 'If you get stuck, write what you tried. That is exactly what escalation notes are for.'],
  out: ['Ten ticket write-ups with root cause, fix, and priority', 'Three escalation notes', 'Three knowledge base articles on GitHub'],
  resume: 'Resolved 10 simulated help desk incidents in Jira Service Management covering account access, networking, performance, phishing response, onboarding, and offboarding; wrote escalation notes and knowledge base articles.' },

{ id: 'lab4', t: 'Lab 4: AI-Assisted Troubleshooting', time: '3 to 4 hours', due: '2026-12-29',
  goal: 'Learn to use AI to troubleshoot faster without trusting it blindly: check every answer, test safely, and keep private information out.',
  why: 'Many IT teams now allow AI tools but care a lot about data safety and accuracy. Showing both skills sets you apart.',
  soft: ['Any free AI assistant', 'Your Windows VM from Lab 1 (use a clone or a snapshot before testing)', 'Official documentation (Microsoft Learn) for checking answers'],
  links: [['Microsoft Learn documentation', 'https://learn.microsoft.com/'], ['GitHub', 'https://github.com/']],
  notes: ['Free AI tools have usage limits. If you hit one, wait or use another free tool. Do not buy anything.', 'Treat anything you type into an AI tool as something that could be stored. Follow your employer\'s policy once you have a job.'],
  sections: [
    { h: 'Part A: Safety rules first (about 30 minutes)', s: [
      'Write your own redaction checklist. Never paste: passwords, API keys or tokens, customer or employee names, email addresses, IP addresses or hostnames from a real company, serial numbers, or screenshots showing personal data.',
      'Practice redacting: take 3 error messages from Lab 1 and replace anything sensitive with placeholders like [USER], [HOSTNAME], [IP]. Save the before and after.',
      'Write a rule for yourself: "If I would not post it on a public website, I do not paste it into AI."'] },
    { h: 'Part B: Run five real problems (about 1.5 hours)', s: [
      'Choose 5 problems from Lab 1 (for example DNS, slow PC, locked-out user, system file errors, disabled adapter). Reset the VM to the clean state for each one.',
      'Write each prompt in this shape: the operating system and version, the symptom, exactly what you already tried, the exact error text (redacted), and ask for numbered steps, the risks of each step, and how to confirm it worked.',
      'Paste each prompt into the AI tool and save the answer.',
      'Before running anything, check each step against the official documentation. Mark each step Correct, Partly correct, or Wrong.',
      'Run read-only commands first (for example `ipconfig /all`, `Get-Service`, `Get-WinEvent`). Only then run changes, and only in the VM.',
      'Watch for red flags and write down any you find: commands that delete or format, registry edits with no backup, turning off antivirus or the firewall, downloading unknown tools, or steps that skip the cause.',
      'Record the outcome: did it fix the problem, did it make it worse, did you have to correct it?'] },
    { h: 'Part C: Test the weak points (about 45 minutes)', s: [
      'Ask the AI about a PowerShell command or setting that does not exist (invent a fake cmdlet name). Record how it responds and how you proved it was fake using `Get-Command` or the documentation.',
      'Ask the same question two different ways and compare answers. Note any differences.',
      'Write a short paragraph: three situations where you would not use AI at work (for example anything with customer data, security incidents, or legal issues).'] },
    { h: 'Part D: Publish it (about 1 hour)', s: [
      'Create a GitHub repository named `ai-assisted-troubleshooting`.',
      'In the README add a table with these columns: Problem, redacted prompt, AI answer summary, how I verified it, result, correction.',
      'Add your redaction checklist and the one-page "Safe use of AI at work" checklist.',
      'Add a short "Lessons learned" section with at least 3 specific mistakes the AI made or risks you caught.',
      'Paste the repository link in the box below and add the resume bullet.'] }
  ],
  tips: ['The point is judgment, not speed. Interviewers like hearing what you caught.', 'Never run a command you cannot explain.', 'Keep all testing inside the VM.'],
  out: ['GitHub repository with 5 documented AI-assisted fixes and verification', 'Redaction checklist', 'One-page checklist: safe use of AI at work'],
  resume: 'Used AI tools to troubleshoot five Windows problems while verifying every answer against official documentation and testing in a virtual machine; wrote a data-protection checklist covering redaction and safe use of AI at work.' }
];
})();
