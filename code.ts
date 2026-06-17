// Timestamp — inserts a structured timestamp metadata block into a selected
// Frame or Section. UI lives in ui.html and communicates via postMessage.

const FONT_CANDIDATES: ReadonlyArray<FontName> = [
  { family: "Geist Mono", style: "Regular" },
  { family: "Roboto Mono", style: "Regular" },
  { family: "Inter", style: "Regular" },
];

const FONT_BOLD_CANDIDATES: ReadonlyArray<FontName> = [
  { family: "Geist Mono", style: "Medium" },
  { family: "Roboto Mono", style: "Medium" },
  { family: "Inter", style: "Medium" },
];

const EDGE_OFFSET = 24;
const FRAME_PADDING = 14;
const FRAME_SPACING = 8;
const TEXT_SIZE = 12;
const LABEL_COLOR: RGB = { r: 0.04, g: 0.04, b: 0.05 };
const MUTED_COLOR: RGB = { r: 0.34, g: 0.35, b: 0.39 };
const ACCENT_GREEN: RGB = { r: 0.27, g: 0.71, b: 0.13 };
const BG_COLOR: RGB = { r: 1, g: 1, b: 1 };
const BORDER_COLOR: RGB = { r: 0.89, g: 0.89, b: 0.91 };

type ValidParent = FrameNode | SectionNode;

interface InsertMessage {
  type: "insert";
  createdBy: string;
  note: string;
}

interface CancelMessage {
  type: "cancel";
}

type UIMessage = InsertMessage | CancelMessage;

figma.showUI(__html__, { width: 320, height: 360, themeColors: true });

void sendInitialContext();

figma.on("selectionchange", () => {
  figma.ui.postMessage({
    type: "selection",
    valid: getValidSelection() !== null,
  });
});

figma.ui.onmessage = async (msg: UIMessage): Promise<void> => {
  if (msg.type === "cancel") {
    figma.closePlugin();
    return;
  }

  if (msg.type === "insert") {
    const parent = getValidSelection();
    if (!parent) {
      figma.ui.postMessage({
        type: "error",
        message: "Please select a Frame or Section.",
      });
      return;
    }

    try {
      await insertTimestamp(parent, msg.createdBy.trim(), msg.note);
      figma.notify("Timestamp inserted");
      figma.closePlugin();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to insert timestamp.";
      figma.ui.postMessage({ type: "error", message });
    }
  }
};

async function sendInitialContext(): Promise<void> {
  const user = figma.currentUser;
  figma.ui.postMessage({
    type: "init",
    userName: user?.name ?? "",
    valid: getValidSelection() !== null,
  });
}

function getValidSelection(): ValidParent | null {
  const selection = figma.currentPage.selection;
  if (selection.length !== 1) return null;
  const node = selection[0];
  if (node.type === "FRAME" || node.type === "SECTION") {
    return node;
  }
  return null;
}

async function loadAvailableFont(candidates: ReadonlyArray<FontName>): Promise<FontName> {
  for (const font of candidates) {
    try {
      await figma.loadFontAsync(font);
      return font;
    } catch {
      // Try next candidate.
    }
  }
  throw new Error("Could not load a monospace font (Geist Mono, Roboto Mono, or Inter).");
}

function formatDate(date: Date): string {
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const day = String(date.getDate()).padStart(2, "0");
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

function formatTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

const AVATAR_SIZE = 16;

const URL_PATTERN = /https?:\/\/[^\s]+/g;

// Returns null when the user has no avatar or the fetch fails — the
// timestamp is inserted without it.
async function createAvatarNode(): Promise<EllipseNode | null> {
  const user = figma.currentUser;
  if (!user || !user.photoUrl) return null;
  try {
    const image = await figma.createImageAsync(user.photoUrl);
    const avatar = figma.createEllipse();
    avatar.name = "Avatar";
    avatar.resize(AVATAR_SIZE, AVATAR_SIZE);
    avatar.fills = [{ type: "IMAGE", imageHash: image.hash, scaleMode: "FILL" }];
    return avatar;
  } catch {
    return null;
  }
}

function applyHyperlinks(node: TextNode): void {
  const text = node.characters;
  let match: RegExpExecArray | null;
  while ((match = URL_PATTERN.exec(text)) !== null) {
    let url = match[0];
    // Strip punctuation that likely ends the sentence, not the URL.
    while (/[.,;:!?)\]]$/.test(url)) {
      url = url.slice(0, -1);
    }
    if (url.length === 0) continue;
    const start = match.index;
    const end = start + url.length;
    node.setRangeHyperlink(start, end, { type: "URL", value: url });
    node.setRangeTextDecoration(start, end, "UNDERLINE");
  }
}

function makeTextNode(
  name: string,
  characters: string,
  font: FontName,
  color: RGB,
): TextNode {
  const node = figma.createText();
  node.name = name;
  node.fontName = font;
  node.fontSize = TEXT_SIZE;
  node.characters = characters;
  node.fills = [{ type: "SOLID", color }];
  node.lineHeight = { value: 150, unit: "PERCENT" };
  return node;
}

async function insertTimestamp(
  parent: ValidParent,
  createdByInput: string,
  noteInput: string,
): Promise<void> {
  const regular = await loadAvailableFont(FONT_CANDIDATES);
  const medium = await loadAvailableFont(FONT_BOLD_CANDIDATES);

  const now = new Date();
  const user = figma.currentUser;
  const createdBy = createdByInput.length > 0 ? createdByInput : (user?.name ?? "Unknown");
  const note = noteInput.trim();

  const frame = figma.createFrame();
  frame.name = "Timestamp";
  frame.layoutMode = "VERTICAL";
  frame.primaryAxisSizingMode = "AUTO";
  frame.counterAxisSizingMode = "AUTO";
  frame.paddingTop = FRAME_PADDING;
  frame.paddingBottom = FRAME_PADDING;
  frame.paddingLeft = FRAME_PADDING;
  frame.paddingRight = FRAME_PADDING;
  frame.itemSpacing = FRAME_SPACING;
  frame.cornerRadius = 8;
  frame.fills = [{ type: "SOLID", color: BG_COLOR }];
  frame.strokes = [{ type: "SOLID", color: BORDER_COLOR }];
  frame.strokeWeight = 1;
  frame.strokeAlign = "INSIDE";

  const dateTimeNode = makeTextNode(
    "Date & Time",
    `${formatDate(now)} ${formatTime(now)}`,
    regular,
    ACCENT_GREEN,
  );
  dateTimeNode.locked = true;
  frame.appendChild(dateTimeNode);

  const createdByText = makeTextNode(
    "Name",
    `Created by: ${createdBy}`,
    medium,
    LABEL_COLOR,
  );

  const avatar = await createAvatarNode();
  if (avatar) {
    const createdByRow = figma.createFrame();
    createdByRow.name = "Created By";
    createdByRow.layoutMode = "HORIZONTAL";
    createdByRow.primaryAxisSizingMode = "AUTO";
    createdByRow.counterAxisSizingMode = "AUTO";
    createdByRow.counterAxisAlignItems = "CENTER";
    createdByRow.itemSpacing = 6;
    createdByRow.fills = [];
    createdByRow.appendChild(createdByText);
    createdByRow.appendChild(avatar);
    frame.appendChild(createdByRow);
  } else {
    createdByText.name = "Created By";
    frame.appendChild(createdByText);
  }

  if (note.length > 0) {
    const noteNode = makeTextNode("Note", note, regular, MUTED_COLOR);
    applyHyperlinks(noteNode);
    noteNode.layoutAlign = "STRETCH";
    noteNode.textAutoResize = "HEIGHT";
    noteNode.resize(220, noteNode.height);
    frame.appendChild(noteNode);
  }

  parent.appendChild(frame);

  frame.x = EDGE_OFFSET;
  frame.y = EDGE_OFFSET;

  figma.currentPage.selection = [frame];
}
