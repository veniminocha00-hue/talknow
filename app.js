(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const client = window.supabaseClient;
  const authScreen = $("authScreen");
  const appShell = $("appShell");
  const authForm = $("authForm");
  const authName = $("authName");
  const authEmail = $("authEmail");
  const authPassword = $("authPassword");
  const authSubmit = $("authSubmit");
  const authMessage = $("authMessage");
  const nameField = $("nameField");
  let signupMode = false;
  let activeUser = null;
  let selectedTherapist = null;
  let bookingBusy = false;
  let toastTimer;

 let therapists = [];
  const exercises = [
    { id: "sounds", icon: "◖", title: "Clear pronunciation", meta: "Sound awareness · 5 min", instruction: "Choose a comfortable sound. Say it slowly three times, then try it in a short word. Pause and breathe whenever you need." },
    { id: "breathing", icon: "❋", title: "Slow and steady", meta: "Breathing pause · 3 min", instruction: "Sit comfortably. Breathe in gently, then breathe out slowly. Repeat a few times without forcing your breath." },
    { id: "reading", icon: "▤", title: "Read aloud", meta: "Everyday sentences · 5 min", instruction: "Read a short sentence aloud at a comfortable pace. Pause at punctuation and repeat the sentence once more." },
    { id: "words", icon: "✿", title: "Word builder", meta: "Everyday vocabulary · 4 min", instruction: "Choose three familiar words. Say each clearly, then use each word in a simple sentence." }
  ];

  function showMessage(element, message, kind = "info") {
    element.textContent = message;
    element.className = `message ${kind}`;
  }

  function showToast(message) {
    const el = $("toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
  }

  function setAuthMode(isSignup) {
    signupMode = isSignup;
    nameField.classList.toggle("hidden", !signupMode);
    authName.required = signupMode;
    authName.autocomplete = signupMode ? "name" : "off";
    authPassword.autocomplete = signupMode ? "new-password" : "current-password";
    $("authTitle").textContent = signupMode ? "Create your account" : "Welcome back!";
    authSubmit.textContent = signupMode ? "Create account" : "Login";
    $("authSwitchText").textContent = signupMode ? "Already have an account?" : "Don't have an account?";
    $("authSwitch").textContent = signupMode ? "Login" : "Sign up";
    authMessage.textContent = "";
  }

  function setUserUI(profile) {
    const fullName = profile?.full_name || activeUser?.user_metadata?.full_name || activeUser?.email?.split("@")[0] || "TalkNow member";
    const firstName = fullName.trim().split(/\s+/)[0] || "there";
    $("welcomeName").textContent = firstName;
    $("sidebarName").textContent = fullName;
    $("sidebarAvatar").textContent = firstName.slice(0, 1).toUpperCase();
    $("topAvatar").textContent = firstName.slice(0, 1).toUpperCase();
    $("bookingName").value = fullName;
   
    const sidebarRole = $("sidebarRole");

if (sidebarRole) {
    const roleLabels = {
        admin: "Administrator account",
        therapist: "Therapist account",
        patient: "Patient account"
    };

    sidebarRole.textContent =
        roleLabels[profile?.role] || "Member account";
}
  }

  async function loadProfile(user) {
    const { data, error } = await client.from("profiles").select("full_name,email,role").eq("id", user.id).maybeSingle();
    if (error) console.warn("Profile read warning:", error.message);
    return data || { full_name: user.user_metadata?.full_name || user.email?.split("@")[0], email: user.email, role: "patient" };
  }

  async function enterApp(user) {
    activeUser = user;
    const profile = await loadProfile(user);
    setUserUI(profile);
    const adminNavLink = $("adminNavLink");

if (adminNavLink) {
    adminNavLink.hidden = profile.role !== "admin";
    adminNavLink.style.display =
        profile.role === "admin" ? "flex" : "none";
}
    authScreen.classList.add("hidden");
    appShell.classList.remove("hidden");
    renderExercises();
    await loadTherapists();
   if (profile.role === "admin") {
    navigate("admin");
} else if (profile.role === "therapist") {
    navigate("therapist");
} else {
    navigate("home");
}

if (profile.role === "therapist") {
    await loadTherapistDashboard();
}
   if (profile.role === "admin") {
    await loadAdminDashboard();
}
 await refreshStats();
  }

  function leaveApp() {
    activeUser = null;
    appShell.classList.add("hidden");
    authScreen.classList.remove("hidden");
    authForm.reset();
    setAuthMode(false);
  }

  $("authSwitch").addEventListener("click", () => setAuthMode(!signupMode));

  authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!client) return showMessage(authMessage, "Supabase is not configured. Check config.js.", "error");
    authSubmit.disabled = true;
    showMessage(authMessage, signupMode ? "Creating your account…" : "Signing you in…");
    try {
      if (signupMode) {
        const { data, error } = await client.auth.signUp({
          email: authEmail.value.trim(),
          password: authPassword.value,
          options: { data: { full_name: authName.value.trim() } }
        });
        if (error) throw error;
        if (data.session && data.user) {
          showMessage(authMessage, "Account created. Welcome to TalkNow!", "success");
          await enterApp(data.user);
        } else {
          showMessage(authMessage, "Account created. Check your email to confirm, then log in.", "success");
          setAuthMode(false);
        }
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email: authEmail.value.trim(), password: authPassword.value });
        if (error) throw error;
        showMessage(authMessage, "Login successful.", "success");
        await enterApp(data.user);
      }
    } catch (error) {
      showMessage(authMessage, error.message || "Something went wrong. Please try again.", "error");
    } finally {
      authSubmit.disabled = false;
    }
  });

  async function logout() {
    if (!client) return;
    const { error } = await client.auth.signOut();
    if (error) return showToast(`Log out failed: ${error.message}`);
    leaveApp();
  }
  $("logoutButton").addEventListener("click", logout);

  function navigate(view) {
    document.querySelectorAll(".view").forEach((section) => section.classList.toggle("active", section.id === `view-${view}`));
    document.querySelectorAll("[data-view]").forEach((button) => {
      if (button.classList.contains("nav-link")) button.classList.toggle("active", button.dataset.view === view);
    });
    const labels = { home: "Overview", therapists: "Find a therapist", practice: "Speech practice", progress: "My progress" ,admin: "Admin Dashboard"};
    $("pageName").textContent = labels[view] || "Overview";
    $("sidebar").classList.remove("open");
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (view === "progress") refreshStats();
  }

  document.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.view)));
  $("mobileMenu").addEventListener("click", () => $("sidebar").classList.toggle("open"));
  $("todayLabel").textContent = new Intl.DateTimeFormat("en", { weekday: "short", day: "numeric", month: "short" }).format(new Date());

  function renderTherapists() {
    const query = $("therapistSearch").value.trim().toLowerCase();
    const specialty = $("specialtyFilter").value;
    const filtered = therapists.filter((person) => {
      const matchesQuery = `${person.name} ${person.specialty} ${person.bio}`.toLowerCase().includes(query);
      return matchesQuery && (specialty === "all" || person.specialty === specialty);
    });
    $("therapistGrid").innerHTML = filtered.length ? filtered.map((person) => `
      <article class="therapist-card">
        <div class="therapist-head"><span class="therapist-avatar">${person.initials}</span><div><h3>${person.name}</h3><p>${person.specialty}</p></div></div>
        <p class="therapist-bio">${person.bio}</p>
        <div class="therapist-meta"><span>${person.experience}</span><strong>${person.fee}</strong></div>
        <button class="btn btn-primary full-width" data-book="${person.id}">Request appointment</button>
      </article>`).join("") : `<div class="empty-state">No sample therapists match that search.</div>`;
  }
  $("therapistSearch").addEventListener("input", renderTherapists);
  $("specialtyFilter").addEventListener("change", renderTherapists);
  $("therapistGrid").addEventListener("click", (event) => {
    const button = event.target.closest("[data-book]");
    if (!button) return;
    selectedTherapist = therapists.find((person) => person.id === button.dataset.book);
    if (!selectedTherapist) return;
    $("modalTherapist").textContent = `${selectedTherapist.name} · ${selectedTherapist.specialty} · ${selectedTherapist.fee}`;
    $("bookingMessage").textContent = "";
    $("bookingDate").min = new Date().toISOString().slice(0, 10);
    $("modalBackdrop").classList.remove("hidden");
  });

  function closeBooking() {
    $("modalBackdrop").classList.add("hidden");
    selectedTherapist = null;
  }
  $("modalClose").addEventListener("click", closeBooking);
  $("modalBackdrop").addEventListener("click", (event) => { if (event.target === $("modalBackdrop")) closeBooking(); });

  $("bookingForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (bookingBusy) return;
    if (!client || !activeUser) {
      showMessage($("bookingMessage"), "Please log in before requesting an appointment.", "error");
      return;
    }
    if (!selectedTherapist) {
      showMessage($("bookingMessage"), "Please select a therapist first.", "error");
      return;
    }
    const date = $("bookingDate").value;
    const time = $("bookingTime").value;
    if (!date) return showMessage($("bookingMessage"), "Choose a date for your appointment.", "error");
    const appointmentDate = new Date(`${date}T${time}:00`).toISOString();
    bookingBusy = true;
    $("bookingSubmit").disabled = true;
    showMessage($("bookingMessage"), "Saving your request to TalkNow…");
    try {
      const { error } = await client.from("appointments").insert({
        patient_id: activeUser.id,
        therapist_id: selectedTherapist.id,
        appointment_date: appointmentDate,
        status: "pending",
        notes: `Requested therapist: ${selectedTherapist.name} (${selectedTherapist.specialty})`
      });
      if (error) throw error;
      showMessage($("bookingMessage"), "Appointment request saved to Supabase!", "success");
      showToast("Appointment request saved.");
      await refreshStats();
      setTimeout(closeBooking, 1400);
    } catch (error) {
      console.error("Appointment insert failed:", error);
      showMessage($("bookingMessage"), `Could not save: ${error.message}`, "error");
    } finally {
      bookingBusy = false;
      $("bookingSubmit").disabled = false;
    }
  });
async function loadTherapists() {
    const grid = $("therapistGrid");
    grid.innerHTML = '<p>Loading therapists...</p>';

    const { data, error } = await client
        .from("therapists")
        .select("user_id, display_name, specialization, experience_years, bio, session_fee");

    if (error) {
        console.error("Therapist loading error:", error);
        grid.innerHTML = '<p>Could not load therapists.</p>';
        return;
    }

    therapists = (data || []).map(t => ({
        id: t.user_id,
        name: t.display_name || "TalkNow Therapist",
        initials: (t.display_name || "T")
            .split(" ")
            .map(word => word[0])
            .slice(0, 2)
            .join("")
            .toUpperCase(),
        specialty: t.specialization || "Speech therapy",
        experience: `${t.experience_years || 0} years experience`,
        fee: `₹${t.session_fee || 600} / session`,
        bio: t.bio || "Here to support your communication journey."
    }));

    renderTherapists();
}
async function loadTherapistDashboard() {
    const list = $("therapistAppointments");

    if (!client || !activeUser || !list) return;

    list.textContent = "Loading appointments...";

    const { data: appointments, error } = await client
        .from("appointments")
        .select("id, patient_id, appointment_date, status, notes")
        .eq("therapist_id", activeUser.id)
        .order("appointment_date", { ascending: true });

    if (error) {
        console.error("Appointment loading failed:", error);
        list.textContent = "Could not load appointments.";
        return;
    }

    const rows = appointments || [];

    const pending = rows.filter(a => a.status === "pending").length;

    const upcoming = rows.filter(a =>
        ["confirmed", "accepted", "scheduled"].includes(a.status) &&
        new Date(a.appointment_date) >= new Date()
    ).length;

    const patientIds = [...new Set(rows.map(a => a.patient_id).filter(Boolean))];

    $("therapistPendingCount").textContent = pending;
    $("therapistUpcomingCount").textContent = upcoming;
    $("therapistPatientsCount").textContent = patientIds.length;

    let patientNames = {};

    if (patientIds.length) {
        const { data: profiles, error: profileError } = await client
            .from("profiles")
            .select("id, full_name")
            .in("id", patientIds);

        if (profileError) {
            console.warn("Patient names could not be loaded:", profileError.message);
        } else {
            (profiles || []).forEach(p => {
                patientNames[p.id] = p.full_name;
            });
        }
    }

    if (!rows.length) {
        list.textContent = "No appointment requests yet.";
        return;
    }

    const escapeHtml = value => String(value ?? "").replace(
        /[&<>"']/g,
        ch => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[ch]
    );

    list.innerHTML = rows.map(a => `
        <div class="history-item">
            <strong>${escapeHtml(patientNames[a.patient_id] || "Patient")}</strong>
            <p class="muted">
                ${escapeHtml(new Date(a.appointment_date).toLocaleString())}
            </p>
            <p>Status: ${escapeHtml(a.status)}</p>
            <p class="muted">${escapeHtml(a.notes || "")}</p>
            ${a.status === "pending" ? (
    '<div class="appointment-actions">' +
    '<button type="button" class="btn btn-primary" data-appointment-action="confirmed"" data-appointment-id="' + a.id + '">Accept</button>' +
    '<button type="button" class="btn btn-primary data-appointment-action="cancelled" data-appointment-id="' + a.id + '">Reject</button>' +
    '</div>'
) : ''}
        </div>
    `).join("");
    list.onclick = async (event) => {
    const button = event.target.closest("[data-appointment-action]");
    if (!button) return;

    const appointmentId = button.dataset.appointmentId;
    const newStatus = button.dataset.appointmentAction;

    button.disabled = true;

    const { error } = await client
        .from("appointments")
        .update({ status: newStatus })
        .eq("id", appointmentId)
        .eq("therapist_id", activeUser.id);

    if (error) {
        console.error("Appointment update failed:", error);
        showToast("Could not update appointment: " + error.message);
        button.disabled = false;
        return;
    }

    showToast("Appointment " + newStatus + " successfully!");
    await loadTherapistDashboard();
};
}
  async function loadAdminDashboard() {
    const usersList = $("adminUsersList");
    const appointmentsList = $("adminAppointmentsList");

    if (!client || !activeUser) return;
    const { data: adminProfile, error: adminProfileError } =
    await client
        .from("profiles")
        .select("role")
        .eq("id", activeUser.id)
        .single();

if (adminProfileError || adminProfile?.role !== "admin") {
    showToast("Admin access required.");
    navigate("home");
    return;
}

    const safe = value => String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

    const [usersCount, therapistsCount, appointmentsCount, users, appointments] =
        await Promise.all([
            client.from("profiles").select("id", { count: "exact", head: true }),
            client.from("profiles").select("id", { count: "exact", head: true }).eq("role", "therapist"),
            client.from("appointments").select("id", { count: "exact", head: true }),
            client.from("profiles").select("id, full_name, email, role, created_at").order("created_at", { ascending: false }).limit(20),
            client.from("appointments").select("id, appointment_date, status, notes").order("appointment_date", { ascending: false }).limit(20)
        ]);

    $("adminUserCount").textContent = usersCount.error ? "—" : (usersCount.count ?? 0);
    $("adminTherapistCount").textContent = therapistsCount.error ? "—" : (therapistsCount.count ?? 0);
    $("adminAppointmentCount").textContent = appointmentsCount.error ? "—" : (appointmentsCount.count ?? 0);

    if (users.error) {
        console.error("Admin users loading failed:", users.error);
        usersList.textContent = "Could not load users.";
    } else {
        usersList.innerHTML = (users.data || []).map(user => `
            <div class="history-item">
                <strong>${safe(user.full_name || "Unnamed user")}</strong>
                <p class="muted">${safe(user.email)}</p>
                <p class="muted">Role: ${safe(user.role)}</p>
            </div>
        `).join("") || "No users found.";
    }

    if (appointments.error) {
        console.error("Admin appointments loading failed:", appointments.error);
        appointmentsList.textContent = "Could not load appointments.";
    } else {
        appointmentsList.innerHTML = (appointments.data || []).map(appointment => `
            <div class="history-item">
                <strong>Status: ${safe(appointment.status)}</strong>
                <p class="muted">${safe(new Date(appointment.appointment_date).toLocaleString())}</p>
                <p class="muted">${safe(appointment.notes || "")}</p>
            </div>
        `).join("") || "No appointments found.";
    }
}
function renderExercises() {
    const makeItems = (compact) => exercises.map((exercise) => `
      <button class="${compact ? "quick-item" : "practice-card"}" data-exercise="${exercise.id}">
        <span class="exercise-icon">${exercise.icon}</span><span class="exercise-copy"><strong>${exercise.title}</strong><small>${exercise.meta}</small></span><span class="item-arrow">→</span>
      </button>`).join("");
    $("homeExerciseList").innerHTML = makeItems(true);
    $("practiceList").innerHTML = makeItems(false);
  }

  function markPractice(id) {
    const exercise = exercises.find((item) => item.id === id);
    if (!exercise) return;
    $("practiceStage").innerHTML = `<span class="stage-icon">${exercise.icon}</span><div class="eyebrow">YOUR PRACTICE MOMENT</div><h2>${exercise.title}</h2><p>${exercise.instruction}</p><div class="stage-tip">Take your time. Stop whenever you need a break.</div><button id="completeExercise" class="btn btn-primary">I completed this exercise ✓</button>`;
     $("completeExercise").addEventListener("click", async () => {
     const exerciseDbIds = {
    sounds: "1b24d28f-6b06-4cf5-b817-173f4a6c1198",
    breathing: "ff5d84b6-616c-48cd-a38a-650bde764369",
    reading: "cf07abdc-c74b-405c-b4fe-f1c99457aa8c",
    words: "82b573a5-04c0-433c-b414-35ef1907a1f2"
};

const { data: { user }, error: authError } = await client.auth.getUser();

if (authError || !user) {
    showToast("Please log in to save progress.");
    return;
}

const { error: saveError } = await client
    .from("progress")
    .insert({
        patient_id: user.id,
        exercise_id: exerciseDbIds[id],
        completed: true,
        notes: `Completed ${exercise.title}`
    });

if (saveError) {
    console.error("Progress saving failed:", saveError);
    showToast("Could not save progress: " + saveError.message);
    return;
}

const history = JSON.parse(localStorage.getItem("talknow_activity") || "[]");
history.unshift({
    title: exercise.title,
    completed_at: new Date().toISOString()
});
localStorage.setItem("talknow_activity", JSON.stringify(history.slice(0, 30)));
      
      showToast("Nice work. Every attempt counts!");
      refreshStats();
      $("practiceStage").innerHTML = `<span class="stage-icon">✦</span><h2>Well done!</h2><p class="muted">You completed ${exercise.title}. Small steps add up.</p><button class="btn btn-secondary" data-view="practice">Choose another exercise</button>`;
      $("practiceStage").querySelector("[data-view]").addEventListener("click", () => navigate("practice"));
    });
  }
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-exercise]");
    if (trigger) markPractice(trigger.dataset.exercise);
  });

  async function refreshStats() {
   let activities = [];
    let bookingCount = 0;
    if (client && activeUser) {
      const { data: progressRows, error: progressError } = await client
    .from("progress")
    .select("completed_at, notes")
    .eq("patient_id", activeUser.id)
    .eq("completed", true)
    .order("completed_at", { ascending: false });

if (progressError) {
    console.error("Progress loading failed:", progressError);
} else {
    activities = (progressRows || []).map(row => ({
        title: row.notes?.replace(/^Completed /, "") || "Speech exercise",
        completed_at: row.completed_at
    }));
}
      const { count, error } = await client.from("appointments").select("id", { count: "exact", head: true }).eq("patient_id", activeUser.id);
      if (error) console.warn("Could not load appointment count:", error.message);
      else bookingCount = count || 0;
      const patientAppointmentsEl = $("patientAppointments");

if (patientAppointmentsEl) {
    const { data: patientAppointments, error: patientAppointmentsError } =
        await client
            .from("appointments")
            .select("appointment_date, status, notes")
            .eq("patient_id", activeUser.id)
            .order("appointment_date", { ascending: false });

    if (patientAppointmentsError) {
        console.error("Patient appointments loading failed:", patientAppointmentsError);
        patientAppointmentsEl.textContent = "Could not load appointments.";
    } else if (!patientAppointments || patientAppointments.length === 0) {
        patientAppointmentsEl.textContent = "No appointments yet.";
    } else {
        const safeText = value => String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);

        patientAppointmentsEl.innerHTML = patientAppointments.map(appointment => `
            <div class="history-item">
                <strong>Status: ${safeText(appointment.status)}</strong>
                <p class="muted">
                    ${safeText(new Date(appointment.appointment_date).toLocaleString())}
                </p>
                <p class="muted">${safeText(appointment.notes || "")}</p>
            </div>
        `).join("");
    }
}
    }
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const weekly = activities.filter((item) => new Date(item.completed_at).getTime() >= weekAgo).length;
    $("weeklyCount").textContent = weekly;
    $("exerciseCount").textContent = activities.length;
    $("appointmentCount").textContent = bookingCount;
    $("progressSessions").textContent = weekly;
    $("progressExercises").textContent = activities.length;
    $("progressBookings").textContent = bookingCount;
    $("activityHistory").innerHTML = activities.length ? activities.map((item) => `<div class="history-item"><span class="history-check">✓</span><span><strong>${item.title}</strong><small>${new Date(item.completed_at).toLocaleString()}</small></span></div>`).join("") : `<p class="empty-state">Your completed activities will appear here.</p>`;
  }

  async function initialise() {
    renderExercises();
    renderTherapists();
    if (!client) {
      showMessage(authMessage, "Supabase did not initialise. Check your internet connection and config.js.", "error");
      return;
    }
    const { data, error } = await client.auth.getSession();
    if (error) {
      showMessage(authMessage, `Session check failed: ${error.message}`, "error");
      return;
    }
    if (data.session?.user) await enterApp(data.session.user);
  }

  setAuthMode(false);
  initialise();
})();
