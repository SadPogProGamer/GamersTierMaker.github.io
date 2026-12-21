// TierSettings.js
// Handles tier rows, color pickers, row menu actions, tier ordering, tier limits, and tier setting persistence.
// UPDATED: Added "Delete tier and images" menu option
// Designed to stay compatible with index.html, script.js, GameDetails.js, and DatabaseSyncing.js.

const defaultColors = [
  "rgb(191, 255, 127)",
  "rgb(255, 127, 127)",
  "rgb(255, 191, 127)",
  "rgb(255, 223, 127)",
  "#FFFF7F",
  "rgb(191, 255, 127)",
  "rgb(127, 255, 127)",
  "rgb(255, 127, 255)",
];

let tierOrderingStates = {};
let tierLimitStates = {};
let tierColorsArray = []; // Store tier colors in memory
let pendingDeletions = new Set(); // Track tiers marked for deletion
window.pickrInstances = window.pickrInstances || [];

const platformPriority = {
  "Arcade": 0,
  "Atari 2600": 1,
  "Atari 5200": 2,
  "Atari 7800": 3,
  "Atari Jaguar": 4,
  "V.Smile": 5,
  "CD-i": 5.5,
  "Sega Genesis / Mega Drive": 6,
  "Sega Saturn": 7,
  "Sega Dreamcast": 8,
  "NES / Famicom": 9,
  "SNES / Super Famicom": 10,
  "Nintendo 64": 11,
  "Game Boy": 12,
  "Game Boy (Via Backwards Compatibility)": 12,
  "Game Boy Color": 12,
  "Game Boy Color (Via Backwards Compatibility)": 12,
  "Game Boy Advance": 12,
  "GameCube": 13,
  "GameCube (Via Backwards Compatibility)": 13,
  "Nintendo DS": 14,
  "Nintendo DS (Via Backwards Compatibility)": 14,
  "Nintendo 3DS": 15,
  "Nintendo Wii": 16,
  "Nintendo Wii U": 17,
  "Nintendo Switch": 18,
  "Nintendo Switch (Via Backwards Compatibility)": 18,
  "Nintendo Switch 2": 19,
  "PlayStation 1": 20,
  "PlayStation 2": 21,
  "PlayStation 3": 22,
  "PlayStation 4": 23,
  "PlayStation VR": 24,
  "PlayStation 5": 25,
  "PlayStation VR2": 26,
  "PlayStation Portable": 27,
  "PlayStation Vita": 28,
  "Xbox": 29,
  "Xbox 360": 30,
  "Xbox One": 31,
  "Xbox Series X/S": 32,
  "PC": 33,
  "PC (Via Decompilation)": 33.1,
  "PC (Via Recompilation)": 33.2,
  "PC (Via Custom Emulator)": 33.3,
  "Steam Deck": 33,
  "Meta Quest 2": 34,
  "Meta Quest 3": 34,
  "Meta Quest Pro": 34,
  "HTC Vive": 34,
  "HTC Vive Pro": 34,
  "HTC Vive Cosmos": 34,
  "Valve Index": 34,
  "Oculus Rift": 34,
  "Oculus Rift S": 34,
  "Snes9x (SNES)": 10,
  "Mesen (NES)": 9,
  "Visual Boy Advance (Game Boy Advance)": 12,
  "MelonDS (Nintendo DS)": 14,
  "Dolphin (GameCube)": 13,
  "Dolphin (Wii)": 16,
  "Dolphin (Wii / GameCube)": 13,
  "Citra (Nintendo 3DS)": 15,
  "Cemu (Wii U)": 17,
  "DuckStation (PS1)": 20,
  "PCSX2 (PS2)": 21,
  "RPCS3 (PS3)": 22,
  "PPSSPP (PSP)": 27,
  "Vita3K (PS Vita)": 28,
  "Xemu (Xbox)": 29,
  "Xenia (Xbox 360)": 30,
  "Ryujinx (Switch)": 18,
  "Yuzu (Switch)": 18,
  "NES (Nintendo Switch Online)": 9,
  "SNES (Nintendo Switch Online)": 10,
  "Nintendo 64 (Nintendo Switch Online)": 11,
  "Sega Genesis / Mega Drive (Nintendo Switch Online)": 6,
  "Game Boy (Nintendo Switch Online)": 12,
  "Game Boy Advance (Nintendo Switch Online)": 12,
  "Mobile": 100,
};

function tierSettingsLogError(context, err) {
  console.error(`[TierSettings] ${context}`, err);
}

function getTierRows() {
  return Array.from(document.querySelectorAll(".row"));
}

function getImagesBar() {
  return document.getElementById("images-bar");
}

function getMainElement() {
  return document.querySelector("main");
}

function getTierIndexFromRow(row) {
  return getTierRows().indexOf(row);
}

function createMenuButton(iconSrc, alt, onClick) {
  const wrapper = document.createElement("div");
  wrapper.className = "option";

  const image = document.createElement("img");
  image.className = "option-hover";
  image.src = iconSrc;
  image.alt = alt;
  image.addEventListener("click", onClick);

  wrapper.appendChild(image);
  return wrapper;
}

function createActionRow(labelText, onClick, danger = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "row-menu-item action-item";
  if (danger) button.classList.add("delete-tier");
  button.textContent = labelText;
  button.addEventListener("click", onClick);
  return button;
}

function removeExistingRowMenu() {
  document.querySelectorAll(".row-menu-popup").forEach((menu) => menu.remove());
}

function openRowMenu(element, event) {
  event?.stopPropagation?.();

  const existingMenu = document.querySelector(".row-menu-popup");
  const existingOwner = existingMenu?.dataset?.ownerCogId || null;

  if (!element.dataset.menuCogId) {
    element.dataset.menuCogId = `cog-${Math.random().toString(36).slice(2)}`;
  }

  const clickedCogId = element.dataset.menuCogId;

  if (existingMenu && existingOwner === clickedCogId) {
    existingMenu.remove();
    return;
  }

  removeExistingRowMenu();

  const row = element.closest(".row");
  if (!row) return;
  const tierIndex = getTierIndexFromRow(row);

  const menu = document.createElement("div");
  menu.className = "row-menu-popup";
  menu.dataset.ownerCogId = clickedCogId;

  menu.appendChild(
    createActionRow("Add Tier Above", () => {
      const newRow = createNewRow("New tier", "lightslategray");
      row.parentNode.insertBefore(newRow, row);
      rebuildTierStateIndexes();
      try {
        initializeDragula?.();
      } catch (err) {
        tierSettingsLogError("Failed reinitializing dragula after adding row above.", err);
      }
      try { updateTierCounts(countsAreShown()); } catch (e) { }
      menu.remove();
      // NO save to storage
    })
  );

  menu.appendChild(
    createActionRow("Add Tier Below", () => {
      const newRow = createNewRow("New tier", "lightslategray");
      row.parentNode.insertBefore(newRow, row.nextSibling);
      rebuildTierStateIndexes();
      try {
        initializeDragula?.();
      } catch (err) {
        tierSettingsLogError("Failed reinitializing dragula after adding row below.", err);
      }
      try { updateTierCounts(countsAreShown()); } catch (e) { }
      menu.remove();
      // NO save to storage
    })
  );

  // Create checkbox for Order on platform - updates state but does NOT save to storage
  const orderCheckboxRow = document.createElement("label");
  orderCheckboxRow.className = "row-menu-item checkbox-item";
  orderCheckboxRow.style.display = "flex";
  orderCheckboxRow.style.alignItems = "center";
  orderCheckboxRow.style.gap = "8px";
  orderCheckboxRow.style.padding = "8px 10px";
  orderCheckboxRow.style.cursor = "pointer";

  const orderCheckbox = document.createElement("input");
  orderCheckbox.type = "checkbox";
  orderCheckbox.checked = !!tierOrderingStates[tierIndex];
  orderCheckbox.addEventListener("change", async (e) => {
    e.stopPropagation();
    tierOrderingStates[tierIndex] = orderCheckbox.checked;
    if (orderCheckbox.checked) {
      await applyTierRulesFromIndex(tierIndex);
    }
    // NO save to storage - only update in-memory state
  });

  const orderText = document.createElement("span");
  orderText.textContent = "Order on platform";

  orderCheckboxRow.appendChild(orderCheckbox);
  orderCheckboxRow.appendChild(orderText);
  menu.appendChild(orderCheckboxRow);

  // Create checkbox for Limit to 10 - updates state but does NOT save to storage
  const limitCheckboxRow = document.createElement("label");
  limitCheckboxRow.className = "row-menu-item checkbox-item";
  limitCheckboxRow.style.display = "flex";
  limitCheckboxRow.style.alignItems = "center";
  limitCheckboxRow.style.gap = "8px";
  limitCheckboxRow.style.padding = "8px 10px";
  limitCheckboxRow.style.cursor = "pointer";

  const limitCheckbox = document.createElement("input");
  limitCheckbox.type = "checkbox";
  limitCheckbox.checked = !!tierLimitStates[tierIndex];
  limitCheckbox.addEventListener("change", async (e) => {
    e.stopPropagation();
    tierLimitStates[tierIndex] = limitCheckbox.checked;
    if (limitCheckbox.checked) {
      await applyTierRulesFromIndex(tierIndex);
    }
    // NO save to storage - only update in-memory state

    // If a search filter is currently active, refresh the position badges
    // to reflect the tier's new limit state right away.
    const searchInputEl = document.getElementById("search-input");
    if (searchInputEl && typeof parseSearchQuery === "function" && typeof updateTierLimitBadges === "function") {
      const { filteredQuery } = parseSearchQuery(searchInputEl.value);
      updateTierLimitBadges(filteredQuery);
    }
  });

  const limitText = document.createElement("span");
  limitText.textContent = "Limit to 10";

  limitCheckboxRow.appendChild(limitCheckbox);
  limitCheckboxRow.appendChild(limitText);
  menu.appendChild(limitCheckboxRow);

  // NEW: Delete Tier and Images option
  menu.appendChild(
    createActionRow("Delete Tier and Images", () => {
      if (typeof promptDeleteTierAndImages === "function") {
        promptDeleteTierAndImages(row);
      }
      menu.remove();
    }, true)
  );

  menu.appendChild(
    createActionRow("Delete Tier", () => {
      if (typeof promptDeleteTier === "function") {
        promptDeleteTier(() => {
          deleteRowVisualOnly(row);
        });
      } else {
        deleteRowVisualOnly(row);
      }
      menu.remove();
    }, true)
  );

  document.body.appendChild(menu);

  const rect = element.getBoundingClientRect();
  menu.style.position = "absolute";
  menu.style.top = `${window.scrollY + rect.top + 20}px`;
  menu.style.left = `${window.scrollX + rect.right - menu.offsetWidth - 35}px`;

  const closeMenuOnScroll = () => {
    menu.remove();
    document.removeEventListener("click", closeMenu);
    window.removeEventListener("scroll", closeMenuOnScroll, true);
    window.removeEventListener("resize", closeMenuOnScroll);
  };

  const closeMenu = (e) => {
    if (!menu.contains(e.target) && e.target !== element) {
      menu.remove();
      document.removeEventListener("click", closeMenu);
      window.removeEventListener("scroll", closeMenuOnScroll, true);
      window.removeEventListener("resize", closeMenuOnScroll);
    }
  };

  setTimeout(() => {
    document.addEventListener("click", closeMenu);
    window.addEventListener("scroll", closeMenuOnScroll, true);
    window.addEventListener("resize", closeMenuOnScroll);
  }, 0);
}

function createColorPicker(colorPicker, onPreview, onSave, defaultColor) {
  if (typeof Pickr === "undefined") {
    return null;
  }

  const pickr = Pickr.create({
    el: colorPicker,
    theme: "monolith",
    default: defaultColor,
    swatches: defaultColors,
    components: {
      preview: true,
      hue: true,
      interaction: {
        input: true,
        clear: true,
        save: true,
      },
    },
  });

  let originalColor = defaultColor;
  let lastAction = "none";

  pickr.on("change", (color) => {
    const hexColor = color ? color.toHEXA().toString() : "";
    lastAction = "preview";
    onPreview(hexColor);
  });

  pickr.on("save", (color) => {
    const hexColor = color ? color.toHEXA().toString() : "";
    lastAction = "save";
    originalColor = hexColor;
    onSave(hexColor);
    pickr.hide();
  });

  pickr.on("cancel", () => {
    lastAction = "cancel";
    onPreview(originalColor);
    pickr.hide();
  });

  pickr.on("hide", () => {
    if (lastAction === "preview") {
      onPreview(originalColor);
    }
    lastAction = "none";
  });

  colorPicker._pickr = pickr;
  window.pickrInstances.push(pickr);
  return pickr;
}

function moveRow(button, direction) {
  const row = button?.closest?.(".row");
  if (!row) return;

  const main = row.parentNode;
  const rows = Array.from(main.querySelectorAll(".row"));
  const currentIndex = rows.indexOf(row);
  if (currentIndex < 0) return;

  const unassignedContainer = main.querySelector(".unassigned-container");

  if (direction === -1) {
    const prev = row.previousElementSibling;
    if (prev) {
      main.insertBefore(row, prev);
    }
  } else if (direction === 1) {
    const next = row.nextElementSibling;
    if (!next) return;

    if (next.classList.contains("unassigned-container")) {
      main.insertBefore(row, next.nextSibling);
    } else {
      main.insertBefore(next, row);
    }
  }

  try {
    initializeDragula?.();
  } catch (err) {
    console.error("Failed reinitializing dragula after moving row.", err);
  }

  // NO save - only visual update
}

function createNewRow(name = "New tier", color = "lightslategray") {
  const newRow = document.createElement("div");
  newRow.className = "row";

  const tierLabelDiv = document.createElement("div");
  tierLabelDiv.className = "tier-label";
  tierLabelDiv.style.backgroundColor = color;
  tierLabelDiv.setAttribute("contenteditable", true);

  const paragraph = document.createElement("p");
  paragraph.textContent = name;
  paragraph.setAttribute("spellcheck", false);

  const tooltip = document.createElement("div");
  tooltip.className = "tooltip";
  tooltip.setAttribute("contenteditable", false);

  const colorPicker = document.createElement("div");
  colorPicker.className = "color-picker";
  tooltip.appendChild(colorPicker);

  createColorPicker(
    colorPicker,
    (hexColor) => {
      tierLabelDiv.style.backgroundColor = hexColor;
    },
    (hexColor) => {
      tierLabelDiv.style.backgroundColor = hexColor;
      // Only update in-memory tier colors array, NO save to storage
      updateTierColorsInMemory();
    },
    color
  );

  tierLabelDiv.appendChild(paragraph);
  tierLabelDiv.appendChild(tooltip);

  const tierDiv = document.createElement("div");
  tierDiv.className = "tier sort";

  const optionsDiv = document.createElement("div");
  optionsDiv.className = "tier-options";

  const optionsContainer = document.createElement("div");
  optionsContainer.className = "options-container";

  const cog = document.createElement("div");
  cog.className = "option delete";
  const cogImg = document.createElement("img");
  cogImg.className = "option-hover";
  cogImg.src = "assets/Cog.png";
  cogImg.alt = "Menu";
  cogImg.onclick = (event) => openRowMenu(cogImg, event);
  cog.appendChild(cogImg);

  const up = document.createElement("div");
  up.className = "option up";
  const upImg = document.createElement("img");
  upImg.className = "option-hover";
  upImg.src = "assets/chevron-up.svg";
  upImg.alt = "Up";
  upImg.onclick = () => moveRow(upImg, -1);
  up.appendChild(upImg);

  const down = document.createElement("div");
  down.className = "option down";
  const downImg = document.createElement("img");
  downImg.className = "option-hover";
  downImg.src = "assets/chevron-down.svg";
  downImg.alt = "Down";
  downImg.onclick = () => moveRow(downImg, 1);
  down.appendChild(downImg);

  optionsContainer.appendChild(cog);
  optionsContainer.appendChild(up);
  optionsContainer.appendChild(down);
  optionsDiv.appendChild(optionsContainer);

  newRow.appendChild(tierLabelDiv);
  newRow.appendChild(tierDiv);
  newRow.appendChild(optionsDiv);

  return newRow;
}

function addRow(name = "New tier", color = "lightslategray") {
  const main = getMainElement();
  if (!main) return null;

  const newRow = createNewRow(name, color);
  const unassignedContainer = main.querySelector(".unassigned-container");

  if (unassignedContainer) {
    main.insertBefore(newRow, unassignedContainer);
  } else {
    main.appendChild(newRow);
  }

  try {
    initializeDragula?.();
  } catch (err) {
    tierSettingsLogError("Failed reinitializing dragula after adding row.", err);
  }

  updateTierColorsInMemory();
  return newRow;
}

function addRowAbove(referenceRow, name = "New tier", color = "lightslategray") {
  const row = referenceRow?.classList?.contains("row")
    ? referenceRow
    : referenceRow?.closest?.(".row");

  if (!row) return null;

  const newRow = createNewRow(name, color);
  row.parentNode.insertBefore(newRow, row);

  try {
    initializeDragula?.();
  } catch (err) {
    tierSettingsLogError("Failed reinitializing dragula after adding row above.", err);
  }

  rebuildTierStateIndexes();
  updateTierColorsInMemory();
  return newRow;
}

function addRowBelow(referenceRow, name = "New tier", color = "lightslategray") {
  const row = referenceRow?.classList?.contains("row")
    ? referenceRow
    : referenceRow?.closest?.(".row");

  if (!row) return null;

  const newRow = createNewRow(name, color);
  row.parentNode.insertBefore(newRow, row.nextSibling);

  try {
    initializeDragula?.();
  } catch (err) {
    tierSettingsLogError("Failed reinitializing dragula after adding row below.", err);
  }

  rebuildTierStateIndexes();
  updateTierColorsInMemory();
  return newRow;
}

function destroyRowPickers(row) {
  const tooltips = row.querySelectorAll(".tooltip");
  tooltips.forEach((tooltip) => {
    const colorPickerDiv = tooltip.querySelector(".color-picker");
    if (colorPickerDiv && colorPickerDiv._pickr) {
      colorPickerDiv._pickr.destroy();
      window.pickrInstances = window.pickrInstances.filter((p) => p !== colorPickerDiv._pickr);
      delete colorPickerDiv._pickr;
    }
  });
}

function rebuildTierStateIndexes() {
  const rows = getTierRows();
  const nextOrdering = {};
  const nextLimits = {};

  rows.forEach((row, index) => {
    const previousIndex = Number(row.dataset.tierIndexSnapshot ?? index);
    nextOrdering[index] = !!tierOrderingStates[previousIndex];
    nextLimits[index] = !!tierLimitStates[previousIndex];
    row.dataset.tierIndexSnapshot = String(index);
  });

  tierOrderingStates = nextOrdering;
  tierLimitStates = nextLimits;
}

// Visual-only delete - NO saving to storage
function deleteRowVisualOnly(element) {
  const row = element?.classList?.contains("row") ? element : element?.closest?.(".row");
  if (!row) return;

  const imagesBar = getImagesBar();
  const tierContainer = row.children?.[1];
  const imagesInTier = tierContainer ? Array.from(tierContainer.querySelectorAll(".image")) : [];

  imagesInTier.forEach((img) => {
    if (img && imagesBar) {
      imagesBar.appendChild(img);
    }
  });

  destroyRowPickers(row);
  row.remove();

  rebuildTierStateIndexes();

  try {
    initializeDragula?.();
  } catch (err) {
    tierSettingsLogError("Failed reinitializing dragula after deleting row.", err);
  }

  updateTierColorsInMemory();
}

// NEW: Delete tier AND its images (permanent removal)
async function deleteRowAndImages(row) {
  if (!row) return;

  const tierContainer = row.children?.[1];
  const imagesInTier = tierContainer ? Array.from(tierContainer.querySelectorAll(".image")) : [];

  // Confirm with user before permanent deletion
  if (imagesInTier.length > 0) {
    const confirmed = confirm(`This will permanently delete ${imagesInTier.length} image(s) along with this tier. This cannot be undone.`);
    if (!confirmed) return;
  }

  // Delete images permanently
  const deletePromises = imagesInTier.map(async (img) => {
    const imageId = img.dataset.imageId;
    const cloudinaryUrl = img.dataset.cloudinaryUrl || img.dataset.imageSrc || img.src;

    try {
      // Delete from IndexedDB
      await deleteImageMetadataFromIndexedDB(imageId).catch((err) => {
        tierSettingsLogError(`Failed deleting metadata for ${imageId}.`, err);
      });

      await deleteImageFromIndexedDB(imageId).catch((err) => {
        tierSettingsLogError(`Failed deleting IndexedDB image for ${imageId}.`, err);
      });

      // Try to delete from Cloudinary if configured
      if (typeof deleteFromCloudinary === "function") {
        await deleteFromCloudinary(cloudinaryUrl).catch((err) => {
          tierSettingsLogError(`Remote delete failed for ${imageId}.`, err);
        });
      }

      // Remove from DOM
      img.remove();
    } catch (err) {
      tierSettingsLogError(`Failed deleting image ${imageId}.`, err);
    }
  });

  await Promise.all(deletePromises);

  // Remove the tier row
  destroyRowPickers(row);
  row.remove();

  // Rebuild indexes and cleanup
  rebuildTierStateIndexes();

  try {
    initializeDragula?.();
  } catch (err) {
    tierSettingsLogError("Failed reinitializing dragula after deleting row and images.", err);
  }

  updateTierColorsInMemory();

  // Save tier list state after deletion
  await saveImagePositions().catch((err) => {
    tierSettingsLogError("Failed saving image positions after tier+image delete.", err);
  });

  await saveTierListLocally().catch((err) => {
    tierSettingsLogError("Failed local save after tier+image delete.", err);
  });

  // Update counts
  if (typeof updateTierCounts === "function") {
    try {
      updateTierCounts(typeof countsAreShown === "function" ? countsAreShown() : false);
    } catch (err) {
      tierSettingsLogError("Failed updating tier counts after deleting tier and images.", err);
    }
  }

  if (typeof setDropHintVisibility === "function") {
    try {
      setDropHintVisibility();
    } catch (err) {
      tierSettingsLogError("Failed updating drop hint visibility after deleting tier and images.", err);
    }
  }

  // Re-run any active search filters
  try {
    const searchInput = document.getElementById("search-input");
    if (typeof filterImages === "function" && searchInput) {
      filterImages(searchInput.value);
    }
  } catch (err) {
    tierSettingsLogError("Failed re-running search after deleting tier and images.", err);
  }
}

function hasRemoteDeleteEndpoint() {
  return !!(
    typeof CLOUDINARY_CONFIG !== "undefined" &&
    CLOUDINARY_CONFIG &&
    typeof CLOUDINARY_CONFIG.deleteEndpoint === "string" &&
    CLOUDINARY_CONFIG.deleteEndpoint.trim() !== ""
  );
}

function promptDeleteTierAndImages(row) {
  if (!row) return;

  const tierContainer = row.children?.[1];
  const imagesInTier = tierContainer ? Array.from(tierContainer.querySelectorAll(".image")) : [];

  const firstMessage = hasRemoteDeleteEndpoint()
    ? `Delete this tier and permanently remove ${imagesInTier.length} image(s)? This will delete the images from local storage and request remote Cloudinary deletion where possible. This action cannot be undone.`
    : `Delete this tier and permanently remove ${imagesInTier.length} image(s)? This will delete the images from local storage, but remote Cloudinary deletion is not configured. This action cannot be undone.`;

  const confirmed = confirm(firstMessage);
  if (!confirmed) return;

  const secondMessage = hasRemoteDeleteEndpoint()
    ? `This may also delete the images from Cloudinary through your backend. Are you absolutely sure?`
    : `This will permanently delete the tier and images from this app, but remote Cloudinary files may remain. Are you absolutely sure?`;

  if (confirm(secondMessage)) {
    deleteRowAndImages(row);
  }
}

function saveTierColorsToStorage() {
  const tiers = getTierRows().map((row) => {
    const tierLabel = row.querySelector(".tier-label");
    return {
      name: tierLabel?.querySelector("p")?.textContent || "New tier",
      color: tierLabel?.style?.backgroundColor || "lightslategray",
    };
  });

  saveSetting("tierColors", tiers).catch((err) => {
    tierSettingsLogError("Failed saving tier colors.", err);
  });
}

function updateTierColorsInMemory() {
  // Just update in-memory array - no save to storage
  tierColorsArray = getTierRows().map((row) => {
    const tierLabel = row.querySelector(".tier-label");
    return {
      name: tierLabel?.querySelector("p")?.textContent || "New tier",
      color: tierLabel?.style?.backgroundColor || "lightsallegray",
    };
  });
}

function loadTierColors() {
  getSetting("tierColors")
    .then((storedTiers) => {
      if (!Array.isArray(storedTiers) || !storedTiers.length) return;

      const rows = getTierRows();
      const defaultTierCount = rows.length;

      storedTiers.forEach((tier, index) => {
        if (rows[index]) {
          const tierLabel = rows[index].querySelector(".tier-label");
          const tierNameElement = tierLabel?.querySelector("p");
          if (tierNameElement) tierNameElement.textContent = tier.name || `Tier ${index + 1}`;
          if (tierLabel) tierLabel.style.backgroundColor = tier.color || "lightslategray";
        }
      });

      for (let i = defaultTierCount; i < storedTiers.length; i += 1) {
        const tier = storedTiers[i];
        addRow(tier.name || "New tier", tier.color || "lightslategray");
      }

      updateTierColorsInMemory();
    })
    .catch((err) => {
      tierSettingsLogError("Failed loading tier colors.", err);
    });
}

function getSortingPlatformFromMetadata(metadata) {
  if (!metadata) return null;

  const isPcEmulatedVariant =
    metadata.platform === "PC (Via Decompilation)" ||
    metadata.platform === "PC (Via Recompilation)" ||
    metadata.platform === "PC (Via Custom Emulator)";

  if (isPcEmulatedVariant && metadata.originalPlatform) {
    return metadata.originalPlatform;
  }

  return metadata.platform || null;
}

async function getImagePlatformPriority(imageId) {
  try {
    const metadata = await getImageMetadataFromIndexedDB(imageId);
    const sortingPlatform = getSortingPlatformFromMetadata(metadata);
    if (sortingPlatform) {
      const priority = platformPriority[sortingPlatform];
      return priority !== undefined ? priority : 999;
    }
  } catch (err) {
    tierSettingsLogError(`Failed getting platform priority for ${imageId}.`, err);
  }
  return 999;
}

async function sortTierByPlatform(tierContainer) {
  if (!tierContainer) return;

  const images = Array.from(tierContainer.querySelectorAll(".image"));
  const imagePriorities = await Promise.all(
    images.map(async (img, index) => {
      const priority = await getImagePlatformPriority(img.dataset.imageId);
      return {
        element: img,
        priority,
        originalIndex: index,
      };
    })
  );

  imagePriorities.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    return a.originalIndex - b.originalIndex;
  });

  imagePriorities.forEach(({ element }) => {
    tierContainer.appendChild(element);
  });
}

let isApplyingAutomaticTierRules = false;
let pendingAutomaticTierRulesStartIndex = null;
let automaticTierRulesTimer = null;
let tierRulesMutationObserver = null;

function getTierContainerForIndex(rows, tierIndex) {
  return rows[tierIndex]?.children?.[1] || null;
}

function enforceTierLimitForRow(rows, tierIndex, imagesBar) {
  const tierContainer = getTierContainerForIndex(rows, tierIndex);
  if (!tierContainer) return false;

  const tierImages = Array.from(tierContainer.querySelectorAll(".image"));
  if (tierImages.length <= 10) return false;

  const overflow = tierImages.slice(10);
  const nextTierContainer = getTierContainerForIndex(rows, tierIndex + 1);

  if (nextTierContainer) {
    // Keep overflow order while moving it to the start of the next tier.
    const fragment = document.createDocumentFragment();
    overflow.forEach((img) => fragment.appendChild(img));
    nextTierContainer.insertBefore(fragment, nextTierContainer.firstChild);
  } else if (imagesBar) {
    overflow.forEach((img) => imagesBar.appendChild(img));
  }

  return true;
}

// ---- Tier-limit position badges ----
// When a tier has "Limit to 10" enabled, its images are already kept in
// top-10 priority order (see enforceTierLimitForRow above: image 1 is the
// first child, image 10 is the tenth). While a search filter is hiding some
// of those images, the ones still visible show a small badge with their
// original 1-10 position, so you don't lose track of where a game ranked
// once the list gets filtered down.
//
// IMPORTANT: the badges must never be appended inside a tier's ".tier.sort"
// element — that element is a Dragula drag container (see initializeDragula
// in script.js, which collects every ".sort" element). Adding foreign child
// nodes to a Dragula container corrupts its internal DOM bookkeeping and can
// leave a tier stuck mid-drag or throw errors on the next reinit. Instead,
// badges are rendered on a separate ".tier-limit-badge-layer" overlay that's
// a sibling of ".tier" (a direct child of ".row", which is why ".row" is the
// positioned ancestor in styles.css) and is purely decorative
// (pointer-events: none), so Dragula never sees it.

function getTierBadgeLayer(row) {
  if (!row) return null;

  let layer = row.querySelector(".tier-limit-badge-layer");
  if (!layer) {
    layer = document.createElement("div");
    layer.className = "tier-limit-badge-layer";
    row.appendChild(layer);
  }

  return layer;
}

function clearTierLimitBadges(row) {
  if (!row) return;
  const layer = row.querySelector(".tier-limit-badge-layer");
  if (layer) layer.innerHTML = "";
}

function renderTierLimitBadgesForRow(row, tierContainer) {
  if (!row || !tierContainer) return;

  const layer = getTierBadgeLayer(row);
  if (!layer) return;

  const tierImages = Array.from(tierContainer.querySelectorAll(".image"));

  tierImages.forEach((img, index) => {
    const position = index + 1;
    if (position > 10) return; // only the top-10 slots get a position number
    if (img.style.display === "none") return; // only badge images still visible after filtering

    const badge = document.createElement("div");
    badge.className = "tier-limit-badge";
    badge.textContent = String(position);

    // img.offsetLeft/offsetTop are relative to .row (the nearest positioned
    // ancestor for both the image and this badge layer), so they can be
    // used directly without any extra coordinate math.
    const badgeHeight = Math.max(11, Math.round(img.offsetHeight * 0.22));
    badge.style.left = `${img.offsetLeft}px`;
    badge.style.top = `${img.offsetTop + img.offsetHeight - badgeHeight}px`;
    badge.style.width = `${img.offsetWidth}px`;
    badge.style.height = `${badgeHeight}px`;

    layer.appendChild(badge);
  });
}

// Called from SearchFunction.js after every filter pass. `filteredQuery`
// is the same normalized/command-stripped query filterImages() computes,
// so badges only appear while an actual filter is narrowing the results.
function updateTierLimitBadges(filteredQuery) {
  const hasActiveFilter = !!(filteredQuery && String(filteredQuery).trim() !== "");
  const rows = getTierRows();

  rows.forEach((row, tierIndex) => {
    clearTierLimitBadges(row);

    if (!hasActiveFilter || !tierLimitStates[tierIndex]) return;

    const tierContainer = getTierContainerForIndex(rows, tierIndex);
    if (!tierContainer) return;

    renderTierLimitBadgesForRow(row, tierContainer);
  });
}

// Layout (and therefore each image's offsetLeft/offsetTop) can shift on
// resize since tiers wrap with flexbox. Re-run with whatever query was
// last applied so badges stay aligned with their images.
window.addEventListener("resize", () => {
  const searchInput = document.getElementById("search-input");
  if (!searchInput) return;

  const { filteredQuery } = typeof parseSearchQuery === "function"
    ? parseSearchQuery(searchInput.value)
    : { filteredQuery: "" };

  updateTierLimitBadges(filteredQuery);
});

async function sortAllEnabledTiersFromIndex(rows, startTierIndex) {
  for (let tierIndex = startTierIndex; tierIndex < rows.length; tierIndex += 1) {
    const tierContainer = getTierContainerForIndex(rows, tierIndex);
    if (!tierContainer || !tierOrderingStates[tierIndex]) continue;

    try {
      await sortTierByPlatform(tierContainer);
    } catch (err) {
      tierSettingsLogError(`Failed sorting tier ${tierIndex} while applying automatic tier rules.`, err);
    }
  }
}

async function applyTierRulesFromIndex(startTierIndex = 0) {
  if (isApplyingAutomaticTierRules) {
    const requestedStart = Math.max(0, Number(startTierIndex) || 0);
    pendingAutomaticTierRulesStartIndex = pendingAutomaticTierRulesStartIndex === null
      ? requestedStart
      : Math.min(pendingAutomaticTierRulesStartIndex, requestedStart);
    return;
  }

  isApplyingAutomaticTierRules = true;

  try {
    let safeStartIndex = Math.max(0, Number(startTierIndex) || 0);
    let passCount = 0;
    let changed = true;

    while (changed && passCount < 25) {
      passCount += 1;
      changed = false;

      const rows = getTierRows();
      const imagesBar = getImagesBar();

      await sortAllEnabledTiersFromIndex(rows, safeStartIndex);

      for (let tierIndex = safeStartIndex; tierIndex < rows.length; tierIndex += 1) {
        if (!tierLimitStates[tierIndex]) continue;
        const didMoveOverflow = enforceTierLimitForRow(rows, tierIndex, imagesBar);
        if (didMoveOverflow) changed = true;
      }

      // Sort again after overflow has been pushed into lower tiers, so the receiving tier
      // immediately respects "Order on platform" too.
      const rowsAfterOverflow = getTierRows();
      await sortAllEnabledTiersFromIndex(rowsAfterOverflow, safeStartIndex);

      // After the first pass, a later overflow can only affect the same/lower tiers.
      safeStartIndex = Math.max(0, safeStartIndex);
    }

    if (passCount >= 25) {
      console.warn("Stopped automatic tier-rule loop after 25 passes to avoid an infinite loop.");
    }
  } finally {
    isApplyingAutomaticTierRules = false;

    if (pendingAutomaticTierRulesStartIndex !== null) {
      const nextStart = pendingAutomaticTierRulesStartIndex;
      pendingAutomaticTierRulesStartIndex = null;
      setTimeout(() => applyTierRulesFromIndex(nextStart), 0);
    }
  }
}

function scheduleAutomaticTierRulesFromIndex(startTierIndex = 0) {
  const safeStartIndex = Math.max(0, Number(startTierIndex) || 0);
  pendingAutomaticTierRulesStartIndex = pendingAutomaticTierRulesStartIndex === null
    ? safeStartIndex
    : Math.min(pendingAutomaticTierRulesStartIndex, safeStartIndex);

  if (automaticTierRulesTimer) return;

  automaticTierRulesTimer = setTimeout(async () => {
    automaticTierRulesTimer = null;
    const nextStart = pendingAutomaticTierRulesStartIndex ?? 0;
    pendingAutomaticTierRulesStartIndex = null;

    try {
      await applyTierRulesFromIndex(nextStart);
      if (typeof saveImagePositions === "function") {
        await saveImagePositions().catch(() => { });
      }
      if (typeof saveTierListLocally === "function") {
        await saveTierListLocally().catch(() => { });
      }
      if (typeof updateTierCounts === "function") {
        updateTierCounts(typeof countsAreShown === "function" ? countsAreShown() : false);
      }
    } catch (err) {
      tierSettingsLogError("Failed applying scheduled automatic tier rules.", err);
    }
  }, 0);
}

function scheduleAutomaticTierRulesForContainer(container) {
  const tierContainer = container?.classList?.contains("sort")
    ? container
    : container?.closest?.(".sort");

  if (!tierContainer || tierContainer.id === "images-bar") return;

  const row = tierContainer.closest(".row");
  const tierIndex = getTierRows().indexOf(row);
  if (tierIndex < 0) return;

  scheduleAutomaticTierRulesFromIndex(tierIndex);
}

function initializeAutomaticTierRuleObserver() {
  if (tierRulesMutationObserver) {
    tierRulesMutationObserver.disconnect();
    tierRulesMutationObserver = null;
  }

  const main = getMainElement();
  if (!main || typeof MutationObserver === "undefined") return;

  tierRulesMutationObserver = new MutationObserver((mutations) => {
    // Do not apply tier rules while Dragula is only hovering/previewing a move.
    // The real drop handler applies the rules after the drop is finalized.
    if (isApplyingAutomaticTierRules) return;
    if (typeof isDraggingImages !== "undefined" && isDraggingImages) return;

    let earliestTierIndex = null;

    mutations.forEach((mutation) => {
      if (mutation.type !== "childList" || !mutation.addedNodes.length) return;

      const target = mutation.target;
      if (!target?.classList?.contains("sort") || target.id === "images-bar") return;

      const hasAddedImage = Array.from(mutation.addedNodes).some((node) => {
        if (!(node instanceof Element)) return false;
        return node.classList?.contains("image") || !!node.querySelector?.(".image");
      });

      if (!hasAddedImage) return;

      const row = target.closest(".row");
      const tierIndex = getTierRows().indexOf(row);
      if (tierIndex < 0) return;

      earliestTierIndex = earliestTierIndex === null ? tierIndex : Math.min(earliestTierIndex, tierIndex);
    });

    if (earliestTierIndex !== null) {
      scheduleAutomaticTierRulesFromIndex(earliestTierIndex);
    }
  });

  tierRulesMutationObserver.observe(main, {
    childList: true,
    subtree: true,
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeAutomaticTierRuleObserver, { once: true });
} else {
  initializeAutomaticTierRuleObserver();
}

// These functions now only update in-memory state - NO saving to storage
async function toggleTierOrdering(tierIndex, enabled) {
  tierOrderingStates[tierIndex] = !!enabled;

  if (enabled) {
    await applyTierRulesFromIndex(tierIndex);
  }
}

async function toggleTierLimit(tierIndex, enabled) {
  tierLimitStates[tierIndex] = !!enabled;

  if (enabled) {
    await applyTierRulesFromIndex(tierIndex);
  }
}

function loadTierOrderingStates() {
  return getSetting("tierOrderingStates")
    .then((stored) => {
      if (stored && typeof stored === "object") {
        tierOrderingStates = stored;
      }
    })
    .catch((err) => {
      tierSettingsLogError("Failed loading tier ordering states.", err);
    });
}

function loadTierLimitStates() {
  return getSetting("tierLimitStates")
    .then((stored) => {
      if (stored && typeof stored === "object") {
        tierLimitStates = stored;
      }
    })
    .catch((err) => {
      tierSettingsLogError("Failed loading tier limit states.", err);
    });
}

function saveHeaderToStorage() {
  const headerTitle = document.getElementById("main-title")?.textContent || "Untitled Tierlist";
  saveSetting("tierListHeader", headerTitle).catch((err) => {
    tierSettingsLogError("Failed saving header.", err);
  });
}

function loadHeaderFromStorage() {
  getSetting("tierListHeader")
    .then((storedHeader) => {
      if (storedHeader) {
        const header = document.getElementById("main-title");
        if (header) header.textContent = storedHeader;
      }
    })
    .catch((err) => {
      tierSettingsLogError("Failed loading header.", err);
    });
}

// Save all tier settings to storage (called by manual save button)
async function saveTierSettingsToStorage() {
  await saveSetting("tierOrderingStates", tierOrderingStates).catch((err) => {
    tierSettingsLogError("Failed saving tier ordering states.", err);
  });
  await saveSetting("tierLimitStates", tierLimitStates).catch((err) => {
    tierSettingsLogError("Failed saving tier limit states.", err);
  });
  await saveTierColorsToStorage();
}

async function applyTierSettingsToRows() {
  await applyTierRulesFromIndex(0);
}

function bindTierSettingsBootEvents() {
  const mainTitle = document.getElementById("main-title");
  if (mainTitle) {
    mainTitle.addEventListener("blur", saveHeaderToStorage);
  }

  document.querySelectorAll(".tooltip").forEach((tooltip) => {
    const tierLabel = tooltip.parentNode;
    const defaultColor = tierLabel.style.backgroundColor || defaultColors[0];
    const colorPicker = tooltip.querySelector(".color-picker");

    if (!colorPicker || colorPicker._pickr) return;

    createColorPicker(
      colorPicker,
      (hexColor) => {
        tierLabel.style.backgroundColor = hexColor;
      },
      (hexColor) => {
        tierLabel.style.backgroundColor = hexColor;
        updateTierColorsInMemory();
      },
      defaultColor
    );
  });

  document.querySelectorAll(".tier-label").forEach((tierLabel) => {
    attachTierLabelKeydownListener(tierLabel);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  bindTierSettingsBootEvents();
});

function insertRowAbove(referenceElement, name = "New tier", color = "lightslategray") {
  const referenceRow = referenceElement?.closest?.(".row");
  if (!referenceRow) return null;

  const newRow = createNewRow(name, color);
  referenceRow.parentNode.insertBefore(newRow, referenceRow);

  try {
    initializeDragula?.();
  } catch (err) {
    console.error("Failed reinitializing dragula after inserting row above.", err);
  }

  updateTierColorsInMemory();
  return newRow;
}

function insertRowBelow(referenceElement, name = "New tier", color = "lightslategray") {
  const referenceRow = referenceElement?.closest?.(".row");
  if (!referenceRow) return null;

  const newRow = createNewRow(name, color);
  referenceRow.parentNode.insertBefore(newRow, referenceRow.nextSibling);

  try {
    initializeDragula?.();
  } catch (err) {
    console.error("Failed reinitializing dragula after inserting row below.", err);
  }

  updateTierColorsInMemory();
  return newRow;
}

function attachTierLabelKeydownListener(tierLabel) {
  tierLabel.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      if (e.shiftKey) {
        e.preventDefault();
        document.execCommand("insertLineBreak");
        setTimeout(() => {
          updateTierColorsInMemory();
        }, 0);
      } else {
        e.preventDefault();
        updateTierColorsInMemory();
        tierLabel.blur();
      }
    }
  });

  tierLabel.addEventListener("blur", () => {
    updateTierColorsInMemory();
  });
}