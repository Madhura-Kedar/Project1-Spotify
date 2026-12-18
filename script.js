// Sonora Studio Audio Engine

const ALBUMS = [
  { id: "tcs", category: "bollywood" },
  { id: "a6", category: "bollywood" },
  { id: "a3", category: "bollywood" },
  { id: "a10", category: "bollywood" },
  { id: "a4", category: "kpop" },
  { id: "ncs", category: "pop" },
  { id: "a9", category: "pop" },
  { id: "a5", category: "pop" }
];

const state = {
  audio: null,
  songs: [],
  albumData: [],
  currentIndex: 0,
  currentFolder: "",
  currentArtist: "Sonora Studio",
  currentCover: "./songs/tcs/cover.jpg",
  shuffle: false,
  repeat: false,
  volume: 0.85,
  muted: false,
  activeCategory: "all"
};

const dom = {
  playBtn: null,
  playIcon: null,
  seekFill: null,
  seekCircle: null,
  songInfo: null,
  playerArtist: null,
  playerCover: null,
  songTime: null,
  volumeSlider: null,
  volumeIcon: null
};

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? "0" + secs : secs}`;
}

async function fetchAlbumSongs(folder) {
  state.currentFolder = folder;
  const res = await fetch(`./${folder}/info.json`);
  const data = await res.json();

  state.currentArtist = data.artist || "Unknown Artist";
  state.currentCover = `./${folder}/cover.jpg`;

  return {
    meta: data,
    tracks: (data.songs || []).map(song => ({
      name: song.replace(/\.mp3$/i, "").replace(/[_-]+/g, " ").trim(),
      path: `./${folder}/${encodeURIComponent(song)}`
    }))
  };
}

function updatePlayIcon(isPlaying) {
  if (!dom.playIcon) return;
  dom.playIcon.src = isPlaying ? "pause.svg" : "play.svg";
  dom.playIcon.alt = isPlaying ? "Pause" : "Play";
}

function updateSpotlight(meta, folder, trackCount) {
  const titleEl = document.getElementById("spotlightTitle");
  const descEl = document.getElementById("spotlightDesc");
  const coverEl = document.getElementById("spotlightCover");
  const metaEl = document.getElementById("spotlightMeta");
  const tagEl = document.getElementById("spotlightTag");

  if (titleEl) titleEl.textContent = meta.title || "Curated Mix";
  if (descEl) descEl.textContent = meta.description || "";
  if (coverEl) coverEl.src = `./${folder}/cover.jpg`;
  if (metaEl) metaEl.textContent = `${trackCount} tracks · ${meta.artist || "Sonora"}`;
  if (tagEl) tagEl.textContent = "Now Selected";
}

function highlightCurrent() {
  document.querySelectorAll(".songlist li[data-index]").forEach(li => {
    li.classList.toggle("active", Number(li.dataset.index) === state.currentIndex);
  });
}

function highlightActiveCard(folder) {
  document.querySelectorAll(".card").forEach(card => {
    card.classList.toggle("active-mix", card.dataset.folder === folder);
  });
}

function playTrack(index, autoPlay = true) {
  if (!state.songs.length) return;
  state.currentIndex = (index + state.songs.length) % state.songs.length;
  const track = state.songs[state.currentIndex];

  if (state.audio) {
    state.audio.pause();
  }

  const audio = new Audio(track.path);
  audio.volume = state.muted ? 0 : state.volume;
  state.audio = audio;

  audio.onplay = () => updatePlayIcon(true);
  audio.onpause = () => updatePlayIcon(false);

  audio.onloadedmetadata = () => {
    dom.songTime.textContent = `0:00 / ${formatTime(audio.duration)}`;
  };

  audio.ontimeupdate = () => {
    if (!audio.duration) return;
    const percent = (audio.currentTime / audio.duration) * 100;
    dom.seekCircle.style.left = `${percent}%`;
    dom.seekFill.style.width = `${percent}%`;
    dom.songTime.textContent = `${formatTime(audio.currentTime)} / ${formatTime(audio.duration)}`;
  };

  audio.onended = () => {
    if (state.repeat) {
      playTrack(state.currentIndex, true);
    } else {
      playNext();
    }
  };

  dom.songInfo.textContent = track.name;
  dom.playerArtist.textContent = state.currentArtist;
  dom.playerCover.src = state.currentCover;
  dom.seekCircle.style.left = "0%";
  dom.seekFill.style.width = "0%";

  highlightCurrent();

  if (autoPlay) {
    audio.play().catch(() => updatePlayIcon(false));
  }
}

function playNext() {
  if (!state.songs.length) return;
  if (state.shuffle && state.songs.length > 1) {
    let nextIdx = state.currentIndex;
    while (nextIdx === state.currentIndex) {
      nextIdx = Math.floor(Math.random() * state.songs.length);
    }
    playTrack(nextIdx, true);
  } else {
    playTrack(state.currentIndex + 1, true);
  }
}

function playPrevious() {
  if (!state.songs.length) return;
  if (state.audio && state.audio.currentTime > 3) {
    state.audio.currentTime = 0;
    return;
  }
  playTrack(state.currentIndex - 1, true);
}

function renderQueue(meta) {
  const songUL = document.querySelector(".songlist ul");
  const countBadge = document.getElementById("trackCountBadge");
  const queueTitle = document.getElementById("queueAlbumTitle");

  if (queueTitle) queueTitle.textContent = meta.title || "Track Queue";
  if (countBadge) countBadge.textContent = `${state.songs.length} tracks`;

  songUL.innerHTML = state.songs
    .map(
      (song, i) => `
      <li data-index="${i}">
        <span class="track-index">${String(i + 1).padStart(2, "0")}</span>
        <img class="invert" src="music.svg" alt="">
        <div class="info">
          <div class="song-title">${song.name}</div>
          <div class="artist">${state.currentArtist}</div>
        </div>
        <div class="eq-bars" aria-hidden="true">
          <span></span><span></span><span></span>
        </div>
      </li>
    `
    )
    .join("");

  songUL.querySelectorAll("li[data-index]").forEach(li => {
    li.onclick = () => playTrack(Number(li.dataset.index), true);
  });
}

async function loadFolder(folder, startIndex = 0, autoPlay = true) {
  const { meta, tracks } = await fetchAlbumSongs(folder);
  state.songs = tracks;

  renderQueue(meta);
  updateSpotlight(meta, folder, tracks.length);
  highlightActiveCard(folder);

  if (tracks.length) {
    playTrack(startIndex, autoPlay);
  }
}

function renderAlbumCards() {
  const container = document.querySelector(".card-container");
  const searchVal = (document.querySelector(".search input")?.value || "").trim().toLowerCase();

  const filtered = state.albumData.filter(item => {
    const matchesCategory = state.activeCategory === "all" || item.category === state.activeCategory;
    if (!matchesCategory) return false;
    if (!searchVal) return true;

    const haystack = [
      item.meta.title,
      item.meta.artist,
      item.meta.description,
      ...(item.meta.songs || [])
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(searchVal);
  });

  if (!filtered.length) {
    container.innerHTML = `<p style="color: var(--text-secondary); padding: 12px 0;">No mixes matched your filter.</p>`;
    return;
  }

  container.innerHTML = filtered
    .map(
      item => `
      <article class="card ${state.currentFolder === `songs/${item.id}` ? "active-mix" : ""}" data-folder="songs/${item.id}">
        <div class="img-wrap">
          <img src="./songs/${item.id}/cover.jpg" alt="${item.meta.title}" loading="lazy">
          <span class="card-badge">${(item.meta.songs || []).length} tracks</span>
          <div class="play-btn" aria-hidden="true">&#9654;</div>
        </div>
        <div class="card-meta">
          <span class="card-artist">${item.meta.artist || "Curated Mix"}</span>
          <h2>${item.meta.title}</h2>
          <p>${item.meta.description}</p>
        </div>
      </article>
    `
    )
    .join("");
}

async function displayAlbums() {
  const results = await Promise.all(
    ALBUMS.map(async album => {
      const res = await fetch(`./songs/${album.id}/info.json`);
      const meta = await res.json();
      return { ...album, meta };
    })
  );

  state.albumData = results;
  renderAlbumCards();

  const container = document.querySelector(".card-container");
  container.onclick = e => {
    const card = e.target.closest(".card");
    if (!card) return;
    loadFolder(card.dataset.folder, 0, true);
  };

  if (results.length) {
    const first = results[0];
    await loadFolder(`songs/${first.id}`, 0, false);
  }
}

function initSidebarMenu() {
  const hamburger = document.querySelector(".hamburger");
  const closeBtn = document.querySelector(".close");
  const sidebar = document.querySelector(".sidebar");

  if (hamburger && sidebar) {
    hamburger.onclick = () => sidebar.classList.add("active");
  }
  if (closeBtn && sidebar) {
    closeBtn.onclick = () => sidebar.classList.remove("active");
  }

  document.addEventListener("click", e => {
    if (sidebar && e.target.closest(".songlist li[data-index]")) {
      sidebar.classList.remove("active");
    }
  });
}

function initModals() {
  const modal = document.getElementById("infoModal");
  const heading = document.getElementById("modalHeading");
  const body = document.getElementById("modalBody");
  const closeModal = document.getElementById("closeModal");

  const contentMap = {
    about: {
      title: "About Sonora",
      html: `<p>Sonora is a lightweight studio-inspired web audio deck built for curated local collections.</p><p>Browse mixes by mood, filter tracks instantly, and enjoy uninterrupted playback.</p>`
    },
    shortcuts: {
      title: "Keyboard Shortcuts",
      html: `
        <p><kbd>Space</kbd> Play or pause current track</p>
        <p><kbd>ArrowRight</kbd> Next track in queue</p>
        <p><kbd>ArrowLeft</kbd> Previous track in queue</p>
        <p><kbd>M</kbd> Mute or unmute audio</p>
      `
    },
    audio: {
      title: "Hi-Fi Studio Audio",
      html: `<p>Direct HTML5 Web Audio playback with zero compression overhead, instant seeking, and gapless queue transitions.</p>`
    },
    profile: {
      title: "Sonora Guest Pass",
      html: `<p>You are listening in Guest Studio mode. All 8 curated mixes and local track queues are unlocked and ready to stream.</p>`
    }
  };

  function openModal(key) {
    const entry = contentMap[key];
    if (!entry || !modal) return;
    heading.textContent = entry.title;
    body.innerHTML = entry.html;
    modal.hidden = false;
  }

  document.querySelectorAll("[data-modal]").forEach(btn => {
    btn.onclick = () => openModal(btn.dataset.modal);
  });

  const profileBtn = document.getElementById("profileBtn");
  if (profileBtn) {
    profileBtn.onclick = () => openModal("profile");
  }

  if (closeModal && modal) {
    closeModal.onclick = () => (modal.hidden = true);
    modal.onclick = e => {
      if (e.target === modal) modal.hidden = true;
    };
  }
}

function initControls() {
  dom.playBtn.onclick = () => {
    if (!state.audio) return;
    state.audio.paused ? state.audio.play() : state.audio.pause();
  };

  document.getElementById("next").onclick = playNext;
  document.getElementById("previous").onclick = playPrevious;

  const shuffleToggle = document.getElementById("shuffleToggle");
  if (shuffleToggle) {
    shuffleToggle.onclick = () => {
      state.shuffle = !state.shuffle;
      shuffleToggle.classList.toggle("active-ctrl", state.shuffle);
      shuffleToggle.setAttribute("aria-pressed", String(state.shuffle));
    };
  }

  const repeatToggle = document.getElementById("repeatToggle");
  if (repeatToggle) {
    repeatToggle.onclick = () => {
      state.repeat = !state.repeat;
      repeatToggle.classList.toggle("active-ctrl", state.repeat);
      repeatToggle.setAttribute("aria-pressed", String(state.repeat));
    };
  }

  const spotlightPlayBtn = document.getElementById("spotlightPlayBtn");
  if (spotlightPlayBtn) {
    spotlightPlayBtn.onclick = () => {
      if (state.audio && state.songs.length) {
        state.audio.paused ? state.audio.play() : state.audio.pause();
      }
    };
  }

  const shuffleMixBtn = document.getElementById("shuffleMixBtn");
  if (shuffleMixBtn) {
    shuffleMixBtn.onclick = () => {
      if (!state.albumData.length) return;
      const randomAlbum = state.albumData[Math.floor(Math.random() * state.albumData.length)];
      loadFolder(`songs/${randomAlbum.id}`, 0, true);
    };
  }

  const seekbar = document.getElementById("seekbar");
  seekbar.onclick = e => {
    if (!state.audio || !state.audio.duration) return;
    const rect = seekbar.getBoundingClientRect();
    const percent = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    state.audio.currentTime = percent * state.audio.duration;
  };

  const muteBtn = document.getElementById("muteBtn");
  const syncVolumeUI = () => {
    if (dom.volumeIcon) {
      dom.volumeIcon.src = state.muted || state.volume === 0 ? "mute.svg" : "volume.svg";
    }
    if (state.audio) {
      state.audio.volume = state.muted ? 0 : state.volume;
    }
  };

  if (muteBtn) {
    muteBtn.onclick = () => {
      state.muted = !state.muted;
      syncVolumeUI();
    };
  }

  dom.volumeSlider.oninput = e => {
    state.volume = Number(e.target.value) / 100;
    state.muted = state.volume === 0;
    syncVolumeUI();
  };

  const searchInput = document.querySelector(".search input");
  const clearSearch = document.getElementById("clearSearch");

  const applySearch = () => {
    const val = searchInput.value.trim().toLowerCase();
    if (clearSearch) clearSearch.hidden = !val;

    document.querySelectorAll(".songlist li[data-index]").forEach(li => {
      li.style.display = li.innerText.toLowerCase().includes(val) ? "flex" : "none";
    });
    renderAlbumCards();
  };

  searchInput.oninput = applySearch;
  if (clearSearch) {
    clearSearch.onclick = () => {
      searchInput.value = "";
      applySearch();
      searchInput.focus();
    };
  }

  document.querySelectorAll(".mood-chips .chip").forEach(chip => {
    chip.onclick = () => {
      document.querySelectorAll(".mood-chips .chip").forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      state.activeCategory = chip.dataset.category;
      renderAlbumCards();
    };
  });

  document.addEventListener("keydown", e => {
    if (e.target.tagName === "INPUT") return;
    if (e.code === "Space") {
      e.preventDefault();
      dom.playBtn.click();
    } else if (e.code === "ArrowRight") {
      playNext();
    } else if (e.code === "ArrowLeft") {
      playPrevious();
    } else if (e.key.toLowerCase() === "m") {
      state.muted = !state.muted;
      syncVolumeUI();
    }
  });
}

async function main() {
  dom.playBtn = document.getElementById("play");
  dom.playIcon = document.getElementById("playIcon");
  dom.seekFill = document.getElementById("seekFill");
  dom.seekCircle = document.querySelector(".circle");
  dom.songInfo = document.querySelector(".songinfo");
  dom.playerArtist = document.getElementById("playerArtist");
  dom.playerCover = document.getElementById("playerCover");
  dom.songTime = document.querySelector(".songtime");
  dom.volumeSlider = document.querySelector(".range input");
  dom.volumeIcon = document.getElementById("volumeIcon");

  initSidebarMenu();
  initModals();
  initControls();
  await displayAlbums();
}

main();
