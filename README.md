# Paper Organizer

![Paper Organizer’s All Papers view showing collections, a mind map and reading progress for four sample papers](docs/screenshots/all-papers.png)

Paper Organizer is a desktop app for keeping track of what you read. Save a paper with its PDF, jot down what you learned and compare it with other studies when you’re ready to write. Your library stays on your computer and works offline without an account.

[Download for Mac, Windows or Linux](#download-paper-organizer) · [Take a visual tour](#visual-tour) · [Back up your library](#back-up-your-library)

## What you can do

- Add a PDF and review the title, authors and other details the app finds.
- Group papers by topic, track what you’ve read and search your notes.
- Connect ideas across papers with visual mind maps.
- Compare papers side by side and save a table for your spreadsheet.
- Bring in references from your personal Zotero library.

## Quick start

### Download Paper Organizer

Choose your operating system first. Each link downloads the latest installer directly.

**On a Mac?** Open **Apple menu → About This Mac**. If **Chip** says Apple M1, M1 Pro, M2 or any newer M-series chip, choose **Mac – Apple Silicon**. If **Processor** says Intel, choose **Mac – Intel**.

| Computer | Processor | Direct download |
| --- | --- | --- |
| **Mac (macOS)** | Apple Silicon (M-series) | [Mac – Apple Silicon (.dmg)](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-macOS-arm64.dmg) |
| **Mac (macOS)** | Intel | [Mac – Intel (.dmg)](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-macOS-x64.dmg) |
| **Windows** | Intel or AMD (64-bit) | [Windows – 64-bit (.exe)](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-Windows-x64.exe) |
| **Linux** | Intel or AMD (64-bit) | [Ubuntu / Debian – x64 (.deb)](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-Linux-x64.deb) · [Linux – x64 (.AppImage)](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-Linux-x64.AppImage) |
| **Linux** | ARM64 | [Ubuntu / Debian – ARM64 (.deb)](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-Linux-arm64.deb) · [Linux – ARM64 (.AppImage)](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-Linux-arm64.AppImage) |

### Mac

Open the `.dmg` file, drag **Paper Organizer** into **Applications**, then open it from **Applications**.

On first launch, macOS may show a warning because Apple hasn’t verified this app or its developer. If macOS says it can’t verify the developer or check the app for malware, continue only if you trust the download. Go to **System Settings → Privacy & Security → Open Anyway**, then confirm **Open**. This option may be unavailable on managed Macs.

If macOS says **“damaged”** or **“will damage your computer”**, stop and don’t open the app. [See Apple’s guide](https://support.apple.com/en-us/102445) or [report the issue](https://github.com/HaniehGRN/PaperOrganizer/issues).

### Windows and Linux

- **Windows** — Open the `.exe` file, follow the prompts and launch Paper Organizer from **Start**.
- **Ubuntu or Debian** — Open the `.deb` file and select **Install**.
- **Linux AppImage** — Open the file’s **Properties**, allow it to run as a program, then double-click it.

### Add your first paper

1. In **All Papers**, choose **Add paper**. Drop in a PDF up to 7 MB or enter the details by hand. A title is enough to get started.
2. Check the suggested title, authors and sections against the original. If the PDF is a scan, you may need to fill these in yourself.
3. Choose a **Reading status** and select any folders under **Collections**. Click **Save paper**. You can change these later with **Edit paper**.

## Visual tour

Imagine you’re reviewing studies on how people remember what they read. The screenshots below follow one fictional library from the first collection to a comparison table.

### Organize a reading list

In **All Papers**, click the folder icon beside **Local collections** to create a topic. Open the collection and use **… → New subcollection** for narrower questions. Here, *Learning & Memory* contains two subcollections, a mind map and five papers.

Use **Filters** to find unread papers or narrow the list by author, keyword, date or priority. The folder icon beside a paper lets you file it in several collections.

![Learning and Memory collection with two subfolders, one mind map and papers marked Reading, Read and Unread](docs/screenshots/library.png)

### Take notes on a paper

Open a title and choose **Full page** for more room. Use **Add section** or **Edit** to record what the authors tested, what they found and where the evidence falls short. In this example, **Scope** explains how two groups divided up the same hour of study time.

![A paper about spacing study sessions, with its authors, keywords, abstract and study design](docs/screenshots/notes.png)

### Connect ideas across papers

In a collection, choose **… → New mind map**. Use **Add note** for a question and **Add paper** to bring studies onto the canvas. Drag from the bottom dot of one card to the top dot of another to connect them. Here, three papers lead to three study habits worth trying.

![Mind map linking a question about learning to three papers and a color-matched study plan for each](docs/screenshots/map.png)

For a map about one paper, open the paper and choose **Add mind map**. You can link a comment to an individual idea. The map’s **…** menu lets you import or export an editable JSON file or **Download as PNG** for a slide.

### Find a detail you remember

If you remember a phrase but forget the title, open **Search**. A search for *recall* brings back two papers, a keyword and a question saved in a comment. Open a result to return to the paper.

![Search results for recall grouped by papers, keywords and comments](docs/screenshots/search.png)

### Revisit recent additions

Use **Recently added** when you remember *when* you saved a paper. Pick a date in the timeline to jump to that day’s papers, then click a title to continue reading.

![Recently added papers grouped by date with a timeline and daily paper counts](docs/screenshots/recent.png)

### Compare studies and export a table

Open **Reports** and select the papers you want to compare. In **Columns**, choose **Title**, **Authors**, **Key claims** and **Limitations**. Check the preview for gaps in your notes, then click **Download CSV** to open the table in a spreadsheet.

![Report preview comparing the claims and limitations of three selected studies](docs/screenshots/reports.png)

## Bring in a Zotero library

If you already use Zotero, open **Menu → Zotero**. Choose **Create key in Zotero** and give the key read access to your personal library. Paste it into **Zotero API key** and select **Connect and sync**. Keep the key private. Use **Sync Zotero** when you want to bring in changes from Zotero.

## Back up your library

Open **Menu → Backup & Restore → Export all data** to save a JSON file with your paper records, collections, notes, comments and mind maps. **Keep a separate copy of your PDFs.** The backup leaves out attachments.

To restore, choose a JSON backup and check the record counts before selecting **Replace current data**. Restoring replaces the current local papers and removes their attached PDFs.

<details>
<summary>Other installation options</summary>

With Docker running, open a terminal in the project folder and run `docker compose up --build`. Go to [Paper Organizer](http://localhost:3001). This creates a separate library.

For desktop builds, see [Mac setup and releases](docs/MACOS_RELEASE.md).
</details>
