// Custom Popup Module
const Popup = {
    show: (title, message, buttons = [{ text: "OK", action: null }]) => {
      const popup = document.createElement("div");
      popup.className = "popup-overlay";
  
      const popupContent = document.createElement("div");
      popupContent.className = "popup-content";
  
      const popupTitle = document.createElement("h3");
      popupTitle.textContent = title;
  
      const popupMessage = document.createElement("p");
      popupMessage.textContent = message;
  
      const popupButtons = document.createElement("div");
      popupButtons.className = "popup-buttons";
  
      buttons.forEach(button => {
        const buttonElement = document.createElement("button");
        buttonElement.textContent = button.text;
        buttonElement.onclick = () => {
          document.body.removeChild(popup);
          if (button.action) button.action();
        };
        popupButtons.appendChild(buttonElement);
      });
  
      popupContent.appendChild(popupTitle);
      popupContent.appendChild(popupMessage);
      popupContent.appendChild(popupButtons);
      popup.appendChild(popupContent);
      document.body.appendChild(popup);
    }
  };
  
  document.addEventListener("DOMContentLoaded", () => {
    // ---------------- Firebase ----------------
    const firebaseConfig = {
      apiKey: "AIzaSyCDZMtQlYwtRjs3FUbqqib9ZSZoViVJHyU",
      authDomain: "speedtyping-sd.firebaseapp.com",
      projectId: "speedtyping-sd",
      storageBucket: "speedtyping-sd.appspot.com",
      messagingSenderId: "34922257849",
      appId: "1:34922257849:web:053c018c47b6d30109ea68"
    };
  
    let firebaseInitialized = false;
    try {
      firebase.initializeApp(firebaseConfig);
      firebaseInitialized = true;
      console.log("Firebase initialized successfully");
    } catch (error) {
      console.error("Firebase initialization error:", error);
      Popup.show("Connection Issue", "Please disable ad blockers or try refreshing the page.", [
        { text: "Refresh", action: () => window.location.reload() }
      ]);
    }
  
    const auth = firebaseInitialized ? firebase.auth() : null;
    const db = firebaseInitialized ? firebase.firestore() : null;
  
    // ---------------- Socket.IO ----------------
    const serverUrl = window.location.hostname === "localhost" ? "http://localhost:3000" : "https://speedtyping-sd.onrender.com";
    let socket;
    try {
      socket = io(serverUrl, {
        path: "/socket.io/",
        transports: ['websocket'],
        reconnectionAttempts: 5,
        reconnectionDelay: 2000
      });
    } catch (error) {
      console.error("Socket.io initialization error:", error);
      Popup.show("Connection Error", "Could not connect to the game server. Refreshing page...", [
        { text: "OK", action: () => window.location.reload() }
      ]);
    }
  
    // ---------------- DOM ----------------
    const loginSection = document.getElementById("login-section");
    const homeSection = document.getElementById("home-section");
    const raceSection = document.getElementById("race-section");
    const usernameInput = document.getElementById("username");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const signupBtn = document.getElementById("signup-btn");
    const loginBtn = document.getElementById("login-btn");
    const logoutBtn = document.getElementById("logout-btn");
    const autoRaceBtn = document.getElementById("auto-race-btn");
    const typingInput = document.getElementById("typing-input");
    const leaderboardList = document.getElementById("leaderboard-list");
    const profileName = document.getElementById("profile-name");
    const roomDisplay = document.getElementById("room-id-display");
    const wpmDisplay = document.getElementById("wpm-display");
    const streakDisplay = document.getElementById("streak-display");
    const raceTextContainer = document.getElementById("race-text-container");
    const raceCountdown = document.getElementById("race-countdown");
    const adminBtnContainer = document.getElementById("admin-text-btn-container");
    const waitingPlayers = document.getElementById("waiting-players");
    const friendsList = document.getElementById("friends-list");
    const addFriendBtn = document.getElementById("add-friend-btn");
    const playersContainer = document.getElementById("players-container");
  
    // Create focus overlay element
    const focusOverlay = document.createElement("div");
    focusOverlay.id = "focus-overlay";
    focusOverlay.innerHTML = `
      <div class="focus-overlay-content">
        <h3>Click to focus on typing</h3>
        <p>The input box is hidden but ready for typing</p>
      </div>
    `;
    focusOverlay.style.display = "none";
    document.body.appendChild(focusOverlay);
  
    const adminUID = "tJODzGio0NPkDX8ZHYGRneibbS02";
  
    // ---------------- State ----------------
    let currentUser = null;
    let currentRaceId = null;
    let keyTimestamps = [];
    let raceText = "";
    let currentStreak = 0;
    let correctChars = 0;
    let totalChars = 0;
    let currentPosition = 0;
    let progressInterval = null;
    let raceStartTime = null;
    let raceCategory = "default";
    let raceDifficulty = "medium";
    let friends = [];
  
    // ---------------- Auth ----------------
    signupBtn.onclick = async () => {
      if (!firebaseInitialized) {
        Popup.show("Connection Error", "Connection error. Please refresh the page.", [
          { text: "Refresh", action: () => window.location.reload() }
        ]);
        return;
      }
  
      const email = emailInput.value.trim();
      const password = passwordInput.value.trim();
      const username = usernameInput.value.trim();
      if (!email || !password || !username) {
        Popup.show("Error", "Please fill all fields.");
        return;
      }
  
      try {
        const cred = await auth.createUserWithEmailAndPassword(email, password);
        await db.collection("users").doc(cred.user.uid).set({ username, email, wpm: 0 });
        Popup.show("Success", "Signup successful!");
      } catch (e) {
        Popup.show("Error", e.message);
      }
    };
  
    loginBtn.onclick = async () => {
      if (!firebaseInitialized) {
        Popup.show("Connection Error", "Connection error. Please refresh the page.", [
          { text: "Refresh", action: () => window.location.reload() }
        ]);
        return;
      }
  
      const email = emailInput.value.trim();
      const password = passwordInput.value.trim();
      if (!email || !password) {
        Popup.show("Error", "Please fill all fields.");
        return;
      }
  
      try {
        await auth.signInWithEmailAndPassword(email, password);
      } catch (e) {
        Popup.show("Error", e.message);
      }
    };
  
    logoutBtn.onclick = async () => {
      if (auth) {
        await auth.signOut();
      }
    };
  
    if (auth) {
      auth.onAuthStateChanged(user => {
        if (user) {
          currentUser = user;
          loginSection.classList.add("hidden");
          homeSection.classList.remove("hidden");
          leaderboardList.parentElement.classList.remove("hidden");
  
          // Get username from Firestore
          db.collection("users").doc(user.uid).get().then(doc => {
            if (doc.exists) {
              profileName.textContent = doc.data().username || user.email;
            } else {
              profileName.textContent = user.email;
            }
          }).catch(error => {
            console.error("Error fetching user data:", error);
            profileName.textContent = user.email;
          });
  
          // Admin Add Text Button
          if (user.uid === adminUID) {
            adminBtnContainer.innerHTML = "";
            const addTextBtn = document.createElement("button");
            addTextBtn.textContent = "Add Race Text";
            addTextBtn.onclick = async () => {
              const text = prompt("Enter text:");
              if (!text) return;
              const category = prompt("Enter category:", "default") || "default";
              const difficulty = prompt("Enter difficulty:", "medium") || "medium";
              try {
                await db.collection("raceTexts").add({
                  text,
                  category,
                  difficulty,
                  createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                Popup.show("Success", "Text added successfully!");
              } catch (e) {
                Popup.show("Error", e.message);
              }
            };
            adminBtnContainer.appendChild(addTextBtn);
          }
  
          // Update friends list
          updateFriendsList();
  
        } else {
          currentUser = null;
          loginSection.classList.remove("hidden");
          homeSection.classList.add("hidden");
          raceSection.classList.add("hidden");
          leaderboardList.parentElement.classList.add("hidden");
          adminBtnContainer.innerHTML = "";
        }
      });
    }
  
    // ---------------- Race ----------------
    autoRaceBtn.onclick = async () => {
      if (!currentUser) {
        Popup.show("Error", "Please login first.");
        return;
      }
      if (!socket || !socket.connected) {
        Popup.show("Connection Error", "Not connected to server. Refreshing page...", [
          { text: "OK", action: () => window.location.reload() }
        ]);
        return;
      }
  
      // Reset state
      keyTimestamps = [];
      if (typingInput) typingInput.value = "";
      if (raceSection) raceSection.classList.remove("hidden");
      if (typingInput) typingInput.classList.add("hidden");
      if (raceTextContainer) raceTextContainer.innerHTML = "";
      currentStreak = 0;
      correctChars = 0;
      totalChars = 0;
      currentPosition = 0;
      if (streakDisplay) streakDisplay.textContent = "Streak: 0";
      if (wpmDisplay) wpmDisplay.textContent = "WPM: 0";
  
      // Clear any existing intervals
      if (progressInterval) {
        clearInterval(progressInterval);
        progressInterval = null;
      }
  
      // Show waiting message
      if (waitingPlayers) {
        waitingPlayers.textContent = "Finding an open race...";
        waitingPlayers.classList.remove("hidden");
      }
  
      // Check for open races on the server
      socket.emit("checkOpenRaces", { uid: currentUser.uid });
    };
  
    // ---------------- Socket.IO Events ----------------
    if (socket) {
      // Check for banned users
      socket.on("banned", ({ message }) => {
        Popup.show("Banned", message, [
          { text: "OK", action: () => window.location.reload() }
        ]);
      });
  
      // Check for open races
      socket.on("openRacesResponse", ({ openRaces }) => {
        if (openRaces && openRaces.length > 0) {
          // Join the first available open race
          const raceId = openRaces[0].id;
          if (waitingPlayers) {
            waitingPlayers.textContent = `Joining race ${raceId}...`;
          }
          socket.emit("joinRace", { raceId, uid: currentUser.uid });
        } else {
          // No open races, create a new one
          if (waitingPlayers) {
            waitingPlayers.textContent = "No race slots are open. Creating a new race...";
          }
          socket.emit("createRace", {
            uid: currentUser.uid,
            category: raceCategory,
            difficulty: raceDifficulty
          });
        }
      });
  
      // Join an existing race
      socket.on("raceJoined", ({ raceId, text, players }) => {
        currentRaceId = raceId;
        if (roomDisplay) roomDisplay.textContent = raceId;
        raceText = text;
        renderRaceText();
        if (players) updateRaceUI({ players });
  
        if (waitingPlayers) {
          waitingPlayers.textContent = "Waiting for race to start...";
        }
      });
  
      // Race started
      socket.on("raceStart", (raceData) => {
        if (waitingPlayers) {
          waitingPlayers.classList.add("hidden");
        }
        startRaceCountdown(raceData);
      });
  
      // Race update (progress, players, etc.)
      socket.on("raceUpdate", (data) => {
        if (data && data.players) {
          updateRaceUI(data);
        }
      });
  
      // Disqualified for inactivity
      socket.on("disqualified", ({ message }) => {
        Popup.show("Disqualified", message, [
          { text: "OK", action: () => window.location.reload() }
        ]);
      });
  
      // Race timeout
      socket.on("raceTimeout", () => {
        if (typingInput) typingInput.disabled = true;
        Popup.show("Race Timeout", "Race time limit reached!", [
          { text: "OK", action: () => window.location.reload() }
        ]);
      });
  
      // Error handling
      socket.on("error", (message) => {
        Popup.show("Error", message, [
          { text: "OK", action: () => window.location.reload() }
        ]);
      });
  
      // Socket connection events
      socket.on("connect", () => {
        console.log("Connected to server");
        if (currentUser) {
          socket.emit("checkBanStatus", { uid: currentUser.uid });
        }
      });
  
      socket.on("disconnect", () => {
        console.log("Disconnected from server");
        Popup.show("Connection Error", "Disconnected from server. Refreshing page...", [
          { text: "OK", action: () => window.location.reload() }
        ]);
      });
  
      socket.on("connect_error", (error) => {
        console.error("Connection error:", error);
        Popup.show("Connection Error", "Could not connect to server. Refreshing page...", [
          { text: "OK", action: () => window.location.reload() }
        ]);
      });
    }
  
    // ---------------- Race Logic ----------------
    function sendProgressUpdate() {
      if (!currentRaceId || !raceText || currentPosition === 0) return;
  
      const elapsedMinutes = (Date.now() - keyTimestamps[0]) / 60000;
      const wpm = elapsedMinutes > 0 ? Math.round((correctChars / 5) / elapsedMinutes) : 0;
      const accuracy = totalChars > 0 ? Math.round((correctChars / totalChars) * 100) : 100;
      const progress = Math.min(100, Math.round((currentPosition / raceText.length) * 100));
  
      if (socket && socket.connected) {
        socket.emit("progressUpdate", {
          raceId: currentRaceId,
          progress,
          wpm,
          accuracy,
          uid: currentUser.uid
        });
      }
    }
  
    function renderRaceText() {
      if (!raceTextContainer) return;
  
      raceTextContainer.innerHTML = "";
      for (let i = 0; i < raceText.length; i++) {
        const charSpan = document.createElement("span");
        charSpan.textContent = raceText[i];
        charSpan.id = `char-${i}`;
        raceTextContainer.appendChild(charSpan);
      }
  
      const firstChar = document.getElementById("char-0");
      if (firstChar) {
        firstChar.classList.add("current-char");
      }
    }
  
    function startRaceCountdown(raceData) {
      let countdown = 3;
      if (raceCountdown) {
        raceCountdown.textContent = `Starting in ${countdown}`;
        raceCountdown.classList.remove("hidden");
      }
  
      const interval = setInterval(() => {
        countdown--;
        if (countdown > 0) {
          if (raceCountdown) {
            raceCountdown.textContent = `Starting in ${countdown}`;
          }
        } else {
          if (raceCountdown) {
            raceCountdown.textContent = "GO!";
          }
          clearInterval(interval);
  
          setTimeout(() => {
            if (raceCountdown) {
              raceCountdown.classList.add("hidden");
            }
            if (typingInput) {
              typingInput.classList.remove("hidden");
            }
  
            raceStartTime = Date.now();
            if (progressInterval) clearInterval(progressInterval);
            progressInterval = setInterval(sendProgressUpdate, 500);
  
            setTimeout(() => {
              if (typingInput) {
                typingInput.focus();
                checkFocus();
              }
            }, 100);
          }, 1000);
        }
      }, 1000);
    }
  
    function checkFocus() {
      if (document.activeElement === typingInput) {
        if (focusOverlay) focusOverlay.style.display = "none";
      } else {
        if (focusOverlay) focusOverlay.style.display = "flex";
      }
    }
  
    function updateRaceUI(data) {
      if (!playersContainer || !data || !data.players) return;
  
      playersContainer.innerHTML = "";
      data.players.forEach(player => {
        const playerDiv = document.createElement("div");
        playerDiv.className = "player-info";
        playerDiv.innerHTML = `
          <span class="player-name">${player.username || 'Unknown'}</span>
          <span class="player-progress">Progress: ${player.progress || 0}%</span>
          <span class="player-wpm">WPM: ${player.wpm || 0}</span>
        `;
        playersContainer.appendChild(playerDiv);
      });
    }
  
    if (typingInput) {
      typingInput.addEventListener("input", (e) => {
        if (!currentRaceId || !raceText) return;
  
        const inputVal = typingInput.value;
        if (inputVal.length > currentPosition + 1) {
          typingInput.value = inputVal.substring(0, currentPosition + 1);
          return;
        }
  
        if (inputVal.length < currentPosition) {
          typingInput.value = inputVal.substring(0, currentPosition);
          return;
        }
  
        if (inputVal.length > currentPosition) {
          totalChars++;
          const newChar = inputVal[currentPosition];
          const expectedChar = raceText[currentPosition];
          const currentCharElement = document.getElementById(`char-${currentPosition}`);
  
          if (newChar === expectedChar) {
            if (currentCharElement) {
              currentCharElement.classList.add("correct");
              currentCharElement.classList.remove("current-char");
            }
  
            correctChars++;
            currentStreak++;
            if (streakDisplay) streakDisplay.textContent = `Streak: ${currentStreak}`;
            currentPosition++;
  
            if (currentPosition < raceText.length) {
              const nextCharElement = document.getElementById(`char-${currentPosition}`);
              if (nextCharElement) {
                nextCharElement.classList.add("current-char");
              }
            }
          } else {
            if (currentCharElement) {
              currentCharElement.classList.add("incorrect");
              currentCharElement.classList.remove("current-char");
            }
  
            if (typingInput) {
              typingInput.classList.add("incorrect-input");
              setTimeout(() => {
                if (typingInput) typingInput.classList.remove("incorrect-input");
              }, 300);
            }
  
            currentStreak = 0;
            if (streakDisplay) streakDisplay.textContent = `Streak: ${currentStreak}`;
            typingInput.value = inputVal.substring(0, currentPosition);
            return;
          }
        }
  
        const elapsedMinutes = (Date.now() - keyTimestamps[0]) / 60000;
        const wpm = elapsedMinutes > 0 ? Math.round((correctChars / 5) / elapsedMinutes) : 0;
        if (wpmDisplay) wpmDisplay.textContent = `WPM: ${wpm}`;
  
        if (currentPosition >= raceText.length) {
          typingInput.disabled = true;
          if (progressInterval) clearInterval(progressInterval);
  
          const accuracy = totalChars > 0 ? Math.round((correctChars / totalChars) * 100) : 100;
          if (socket && socket.connected) {
            socket.emit("progressUpdate", {
              raceId: currentRaceId,
              progress: 100,
              wpm,
              accuracy,
              uid: currentUser.uid
            });
          }
  
          Popup.show("Race Complete", `Your WPM: ${wpm}, Accuracy: ${accuracy}%`, [
            { text: "OK", action: () => window.location.reload() }
          ]);
        }
      });
  
      typingInput.addEventListener("paste", (e) => {
        e.preventDefault();
      });
  
      typingInput.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight" ||
          e.key === "Delete" ||
          (e.key === "Backspace" && typingInput.selectionStart <= currentPosition)) {
          e.preventDefault();
        }
  
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
          keyTimestamps.push(Date.now());
        }
      });
    }
  
    // ---------------- Friends Logic ----------------
    async function updateFriendsList() {
      try {
        const response = await fetch(`/api/friends/${encodeURIComponent(profileName.textContent)}`);
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new TypeError("Response is not JSON");
        }
        friends = await response.json();
        if (friendsList) {
          friendsList.innerHTML = friends.map(friend => `<li>${friend}</li>`).join("");
        }
      } catch (error) {
        console.error("Error updating friends list:", error);
        if (friendsList) {
          friendsList.innerHTML = "<li>Failed to load friends list</li>";
        }
      }
    }
  
    addFriendBtn.onclick = async () => {
      const friendUsername = prompt("Enter friend's username:");
      if (!friendUsername) return;
      try {
        const response = await fetch("/api/send-friend-request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fromUsername: profileName.textContent, toUsername: friendUsername })
        });
        if (response.ok) {
          Popup.show("Success", "Friend request sent!");
        } else {
          Popup.show("Error", "Error sending request.");
        }
      } catch (error) {
        Popup.show("Error", "Error sending request.");
      }
    };
  
    // ---------------- Leaderboard ----------------
    async function updateLeaderboard() {
      try {
        const response = await fetch('https://speedtyping-sd.onrender.com/leaderboard');
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) throw new TypeError("Response is not JSON");
        const leaderboard = await response.json();
  
        if (leaderboardList) {
          leaderboardList.innerHTML = "";
          leaderboard.forEach(user => {
            const li = document.createElement("li");
            li.textContent = `${user.username || user.email}: ${user.wpm || 0} WPM`;
            leaderboardList.appendChild(li);
          });
        }
      } catch (error) {
        console.error("Error fetching leaderboard:", error);
        if (db && leaderboardList) {
          try {
            const snapshot = await db.collection("users").orderBy("wpm", "desc").limit(10).get();
            leaderboardList.innerHTML = "";
            snapshot.forEach(doc => {
              const data = doc.data();
              const li = document.createElement("li");
              li.textContent = `${data.username || data.email}: ${data.wpm || 0} WPM`;
              leaderboardList.appendChild(li);
            });
          } catch (fallbackError) {
            console.error("Fallback leaderboard also failed:", fallbackError);
            if (leaderboardList) leaderboardList.innerHTML = "<li>Leaderboard unavailable</li>";
          }
        } else if (leaderboardList) {
          leaderboardList.innerHTML = "<li>Leaderboard unavailable</li>";
        }
      }
    }
  
    setInterval(updateLeaderboard, 5000);
    updateLeaderboard();
  
    if (!firebaseInitialized) {
      Popup.show("Connection Issue", "Please disable ad blockers for this site and refresh the page.", [
        { text: "Refresh", action: () => window.location.reload() }
      ]);
    }
  });
  