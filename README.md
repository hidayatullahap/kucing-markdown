# Kucing Markdown

A dark Markdown preview for VS Code. Mermaid diagrams open in a full-size tab where you can zoom and move around.

## Use it

1. Open a `.md` file.
2. Click the preview icon at the top right of the editor, or run **Kucing Markdown: Open Preview** from the Command Palette.
3. The preview updates while you type.

## Open a file as "Kucing Markdown"

You can also show a Markdown file in the editor tab itself instead of a side panel:

1. Open the `...` menu at the top right of the tab, or the editor picker in the title bar.
2. Choose **Reopen Editor With...** and pick **Kucing Markdown**.
3. To use it for every Markdown file, choose **Set Default for '*.md'** in the same list and pick **Kucing Markdown**.

## Diagrams

Hover a diagram to see two buttons. Click the diagram or the **Fullscreen** button to open it in its own tab.

| Action | Mouse | Keyboard |
|---|---|---|
| Zoom | Scroll wheel (zooms at the cursor) | `+` and `-` |
| Move | Click and drag | Arrow keys |
| Fit to screen | **Fit** button | `F` |
| Actual size | **100%** button | `0` |
| Jump to a spot | Click or drag in the minimap | |
| Close the tab | **Close** button | `Esc` |

The **Fullscreen** button in the diagram tab hides the VS Code side bars, panels and status bar (VS Code Zen Mode). Press it again to bring them back.

**Copy source** puts the Mermaid code on your clipboard.

## Search

Click in the preview and press `Ctrl+F` (`Cmd+F` on Mac) to open the find bar. It highlights every match and shows how many there are.

| Action | Key |
|---|---|
| Next match | `Enter` |
| Previous match | `Shift+Enter` |
| Close | `Esc` |

Search ignores case. If text is selected when you open the bar, it is used as the search text. Text inside Mermaid diagrams is not searched.

## Scroll position

The preview remembers where you were in each file. It stays in place when you switch tabs, and it comes back after you restart VS Code.

## Build and run

```
npm install
npm run build
```

Press F5 in VS Code to start a test window with the extension loaded.

To make an installable file:

```
npm run package
```

This creates a `.vsix` file. Install it with **Extensions: Install from VSIX...**.

## Not included

- Links to headings inside the same file (`#section`) do not jump.
- Raw HTML inside Markdown is hidden for safety.
