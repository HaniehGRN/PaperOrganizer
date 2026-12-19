# Paper Organizer

Keep your research papers, PDFs and notes together on your computer. You can work offline without an account.

## What you can do

- Add a PDF and review the title, authors and other details the app finds.
- Group papers by topic, track what you’ve read and search your notes.
- Connect ideas across papers with visual mind maps.
- Compare papers side by side and save a table for your spreadsheet.
- Bring in references from your personal Zotero library.

## Quick start

### Mac

1. Open **Apple menu → About This Mac** and look for **Chip** or **Processor**.
2. Open [Paper Organizer releases](https://github.com/HaniehGRN/PaperOrganizer/releases) and choose **v1.1.9 or later**. Skip the Mac files in v1.1.8. Under **Assets**, download one file.
   - **Apple Silicon** (M1, M1 Pro, M2 or newer) → `Paper-Organizer-macOS-arm64.dmg`
   - **Intel** → `Paper-Organizer-macOS-x64.dmg`
3. Open the downloaded file, drag **Paper Organizer** into **Applications**, then open it from **Applications**.

On first launch, macOS may show a warning because Apple hasn’t verified this app or its developer. If macOS says it can’t verify the developer or check the app for malware, continue only if you trust the download. Go to **System Settings → Privacy & Security → Open Anyway**, then confirm **Open**. This option may be unavailable on managed Macs.

If macOS says **“damaged”** or **“will damage your computer”**, stop and don’t open the app. [See Apple’s guide](https://support.apple.com/en-us/102445) or [report the issue](https://github.com/HaniehGRN/PaperOrganizer/issues).

### Windows and Linux

| Computer | Download | How to install |
| --- | --- | --- |
| Windows · 64-bit | [Windows installer](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-Windows-x64.exe) | Open the file, follow the prompts and launch Paper Organizer from Start. |
| Linux · Intel or AMD | [Debian / Ubuntu](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-Linux-x64.deb) · [AppImage](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-Linux-x64.AppImage) | Open the Debian package and select Install. For AppImage, allow execution in file properties, then double-click. |
| Linux · ARM64 | [Debian / Ubuntu](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-Linux-arm64.deb) · [AppImage](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-Linux-arm64.AppImage) | Follow the same Linux steps above. |

### Add your first paper

1. Open **All Papers** and choose **Add paper**.
2. Select a PDF or type the title and authors. Check the details and choose **Save paper**.
3. Open the paper to add notes or mark it as **Read**.

**Back up your work** in **Menu → Backup & Restore**. The backup includes records, notes and mind maps. Keep separate copies of your PDFs because the backup file leaves them out.

<details>
<summary>Other installation options</summary>

With Docker running, open a terminal in the project folder and run `docker compose up --build`. Go to [Paper Organizer](http://localhost:3001). This creates a separate library.

For desktop builds, see [Mac setup and releases](docs/MACOS_RELEASE.md).
</details>
