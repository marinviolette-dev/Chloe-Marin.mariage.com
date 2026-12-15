
(() => {
  "use strict";

  const config = window.MARRIAGE_CONFIG || {};
  const supabase = config.supabase || {};
  const baseUrl = String(supabase.url || "").replace(/\/$/, "");
  const anonKey = supabase.anonKey;

  const dashboardEndpoint = `${baseUrl}/functions/v1/admin-dashboard`;
  const photosEndpoint = `${baseUrl}/functions/v1/admin-data`;
  const loginEndpoint = `${baseUrl}/functions/v1/admin-login`;

  const $ = (id) => document.getElementById(id);

  const state = {
    password: "",
    guests: [],
    stats: null,
    photos: []
  };

  const loginSection = $("login");
  const dashboardSection = $("dashboard");

  function message(target, text, kind = "muted") {
    target.textContent = text;
    target.className = kind;
  }

  async function callEndpoint(endpoint, action = null) {
    if (!endpoint.startsWith("https://") || !anonKey) {
      throw new Error("La configuration Supabase de config.js est incomplète.");
    }

    const body = { password: state.password };
    if (action) body.action = action;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": anonKey,
        "Authorization": `Bearer ${anonKey}`
      },
      body: JSON.stringify(body)
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok || payload.error) {
      throw new Error(payload.error || `Erreur serveur (${response.status}).`);
    }

    return payload;
  }

  function showDashboard() {
    loginSection.hidden = true;
    dashboardSection.hidden = false;
  }

  function showLogin() {
    dashboardSection.hidden = true;
    loginSection.hidden = false;
  }

  function render(data) {
    state.guests = data.guests || [];
    state.stats = data.stats || {};

    $("total-guests").textContent = state.stats.totalGuests ?? 0;
    $("answered").textContent = state.stats.answered ?? 0;
    $("pending").textContent = state.stats.pending ?? 0;
    $("accepted").textContent = state.stats.accepted ?? 0;
    $("declined").textContent = state.stats.declined ?? 0;
    $("people").textContent = state.stats.people ?? 0;

    $("last-updated").textContent =
      `Mis à jour le ${new Date().toLocaleString("fr-FR")}`;

    $("dashboard-message").textContent =
      `${state.guests.length} invitation(s) affichée(s).`;

    renderRows();
    renderBrunch();
  }

  function renderBrunch() {
    const yesGuests = state.guests.filter((guest) =>
      guest.brunch_attendance === true || guest.brunch_attendance === "yes"
    );
    const noGuests = state.guests.filter((guest) =>
      guest.brunch_attendance === false || guest.brunch_attendance === "no"
    );
    const pendingGuests = state.guests.length - yesGuests.length - noGuests.length;
    const people = yesGuests.reduce((total, guest) =>
      total + Math.max(0, Number(guest.brunch_people_count) || 0), 0
    );

    $("brunch-yes").textContent = yesGuests.length;
    $("brunch-no").textContent = noGuests.length;
    $("brunch-pending").textContent = pendingGuests;
    $("brunch-people").textContent = people;
    $("brunch-total").textContent = (people * 20).toLocaleString("fr-FR", {
      style: "currency", currency: "EUR", maximumFractionDigits: 0
    });

    const tbody = $("brunch-rows");
    tbody.replaceChildren();

    for (const guest of state.guests) {
      const accepted = guest.brunch_attendance === true || guest.brunch_attendance === "yes";
      const declined = guest.brunch_attendance === false || guest.brunch_attendance === "no";
      const count = accepted ? Math.max(0, Number(guest.brunch_people_count) || 0) : 0;
      const response = accepted ? "Oui" : declined ? "Non" : "En attente";
      const values = [
        `${guest.first_name || ""} ${guest.last_name || ""}`.trim() || "Invité",
        guest.invite_code || "",
        response,
        accepted ? count : "—",
        accepted ? (count * 20).toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }) : "—"
      ];
      const tr = document.createElement("tr");
      values.forEach((value, index) => {
        const td = document.createElement("td");
        td.textContent = String(value);
        if (index === 2) {
          const badge = document.createElement("span");
          badge.className = `status ${accepted ? "yes" : declined ? "no" : "pending"}`;
          badge.textContent = String(value);
          td.replaceChildren(badge);
        }
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    }

    $("brunch-message").textContent = state.guests.length
      ? "Le montant estimé correspond à 20 € par personne ayant confirmé sa présence au brunch."
      : "Aucune invitation n'est actuellement chargée.";
  }

  function renderRows() {
    const query = $("search").value.trim().toLocaleLowerCase("fr");

    const filtered = state.guests.filter((guest) => {
      const text = [
        guest.first_name,
        guest.last_name,
        guest.invite_code,
        guest.companions,
        guest.diet,
        guest.brunch_attendance,
        guest.brunch_people_count
      ].join(" ").toLocaleLowerCase("fr");

      return text.includes(query);
    });

    const tbody = $("guest-rows");
    tbody.replaceChildren();

    for (const guest of filtered) {
      const tr = document.createElement("tr");
      const attendance = guest.attendance;

      const statusClass =
        attendance === "yes" ? "yes" :
        attendance === "no" ? "no" : "pending";

      const statusText =
        attendance === "yes" ? "Présent" :
        attendance === "no" ? "Absent" : "En attente";

      const values = [
        `${guest.first_name || ""} ${guest.last_name || ""}`.trim(),
        guest.invite_code || "",
        guest.max_guests ?? "",
        statusText,
        attendance === "yes"
          ? (guest.people_count ?? 0)
          : (attendance === "no" ? "0" : "—"),
        guest.companions || "—",
        guest.diet || "—",
        guest.brunch_attendance === true || guest.brunch_attendance === "yes" ? "Oui" :
          guest.brunch_attendance === false || guest.brunch_attendance === "no" ? "Non" : "En attente",
        guest.brunch_people_count ?? 0,
        guest.updated_at
          ? new Date(guest.updated_at).toLocaleDateString("fr-FR")
          : "—"
      ];

      values.forEach((value, index) => {
        const td = document.createElement("td");

        if (index === 3) {
          const badge = document.createElement("span");
          badge.className = `status ${statusClass}`;
          badge.textContent = value;
          td.appendChild(badge);
        } else {
          td.textContent = String(value);
        }

        tr.appendChild(td);
      });

      tbody.appendChild(tr);
    }

    if (!filtered.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 10;
      td.textContent = "Aucun invité ne correspond à cette recherche.";
      tr.appendChild(td);
      tbody.appendChild(tr);
    }
  }

  function renderPhotos(photos) {
    state.photos = photos || [];

    const gallery = $("photo-gallery");
    gallery.replaceChildren();

    $("photo-count").textContent =
      `${state.photos.length} photo(s) reçue(s).`;

    $("download-all-button").disabled = state.photos.length === 0;

    if (!state.photos.length) {
      message($("photo-message"), "Aucune photo n'a encore été envoyée.");
      return;
    }

    message($("photo-message"), "Toutes les photos reçues sont affichées.");

    for (const photo of state.photos) {
      const card = document.createElement("div");
      card.className = "photo-card";

      const img = document.createElement("img");
      img.src = photo.url;
      img.alt = photo.originalName || "Photo envoyée par un invité";
      img.loading = "lazy";

      img.addEventListener("click", () => {
        window.open(photo.url, "_blank", "noopener,noreferrer");
      });

      const info = document.createElement("div");
      info.className = "photo-info";

      const name = document.createElement("p");
      name.textContent = photo.guestName || "Invité inconnu";

      const code = document.createElement("p");
      code.textContent = `Code : ${photo.inviteCode || "—"}`;

      const filename = document.createElement("p");
      filename.textContent = photo.originalName || "Photo sans nom";

      const date = document.createElement("p");
      date.textContent = photo.createdAt
        ? new Date(photo.createdAt).toLocaleString("fr-FR")
        : "Date inconnue";

      info.append(name, code, filename, date);
      card.append(img, info);
      gallery.appendChild(card);
    }
  }

  async function loadPhotos() {
    message($("photo-message"), "Chargement des photos…");

    try {
      const data = await callEndpoint(photosEndpoint);
      renderPhotos(data.photos || []);
    } catch (error) {
      message($("photo-message"), error.message, "error");
      $("photo-count").textContent = "Impossible de charger les photos.";
      $("download-all-button").disabled = true;
    }
  }

  async function loadDashboard() {
    $("refresh-button").disabled = true;

    message(
      $("dashboard-message"),
      "Synchronisation avec Google Sheets et chargement…"
    );

    try {
      const data = await callEndpoint(dashboardEndpoint, "refresh");
      render(data);

      message(
        $("dashboard-message"),
        "Liste synchronisée avec Google Sheets.",
        "success"
      );

      await loadPhotos();

    } catch (error) {
      message($("dashboard-message"), error.message, "error");
    } finally {
      $("refresh-button").disabled = false;
    }
  }

  $("login-form").addEventListener("submit", async (event) => {
    event.preventDefault();

    state.password = $("admin-password").value;
    message($("login-message"), "Vérification…");

    try {
      await callEndpoint(loginEndpoint);

      const data = await callEndpoint(dashboardEndpoint, "refresh");

      showDashboard();
      render(data);
      $("admin-password").value = "";

      message(
        $("dashboard-message"),
        "Connexion réussie. Liste synchronisée.",
        "success"
      );

      await loadPhotos();

    } catch (error) {
      state.password = "";
      message($("login-message"), error.message, "error");
    }
  });

  $("refresh-button").addEventListener("click", loadDashboard);

  $("search").addEventListener("input", renderRows);

  $("logout-button").addEventListener("click", () => {
    state.password = "";
    state.guests = [];
    state.stats = null;
    state.photos = [];

    $("guest-rows").replaceChildren();
    $("photo-gallery").replaceChildren();
    $("photo-count").textContent = "";
    $("photo-message").textContent = "";
    $("zip-message").textContent = "";
    $("download-all-button").disabled = true;

    showLogin();

    message($("login-message"), "Vous êtes déconnecté.");
  });

  $("export-button").addEventListener("click", () => {
    const headers = [
      "Prénom",
      "Nom",
      "Code",
      "Quota",
      "Réponse",
      "Personnes",
      "Accompagnants",
      "Informations alimentaires",
      "Brunch",
      "Personnes au brunch",
      "Date réponse"
    ];

    const rows = state.guests.map((g) => [
      g.first_name,
      g.last_name,
      g.invite_code,
      g.max_guests,
      g.attendance === "yes"
        ? "Présent"
        : g.attendance === "no" ? "Absent" : "En attente",
      g.people_count ?? "",
      g.companions ?? "",
      g.diet ?? "",
      g.brunch_attendance === true || g.brunch_attendance === "yes" ? "Oui" :
        g.brunch_attendance === false || g.brunch_attendance === "no" ? "Non" : "En attente",
      g.brunch_people_count ?? 0,
      g.updated_at ?? ""
    ]);

    const csv = [headers, ...rows].map((row) =>
      row.map((value) =>
        `"${String(value ?? "").replace(/"/g, '""')}"`
      ).join(";")
    ).join("\r\n");

    const blob = new Blob(
      ["\uFEFF" + csv],
      { type: "text/csv;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "confirmations-chloe-marin.csv";
    link.click();

    URL.revokeObjectURL(url);
  });

  // Téléchargement de toutes les photos dans une archive ZIP
  $("download-all-button").addEventListener("click", async () => {
    const button = $("download-all-button");
    const status = $("zip-message");

    if (!state.photos.length) {
      message(status, "Aucune photo à télécharger.", "error");
      return;
    }

    if (typeof JSZip === "undefined") {
      message(
        status,
        "Impossible de charger l'outil ZIP. Vérifie ta connexion Internet et actualise la page.",
        "error"
      );
      return;
    }

    button.disabled = true;
    message(status, "Préparation de l'archive…");

    try {
      const zip = new JSZip();
      let downloaded = 0;

      for (let i = 0; i < state.photos.length; i++) {
        const photo = state.photos[i];

        message(
          status,
          `Téléchargement de la photo ${i + 1} sur ${state.photos.length}…`
        );

        try {
          const response = await fetch(photo.url);

          if (!response.ok) {
            throw new Error(`Erreur HTTP ${response.status}`);
          }

          const blob = await response.blob();

          const originalName = (photo.originalName || `photo-${i + 1}`)
            .split("/")
            .pop()
            .replace(/[\\/:*?"<>|]/g, "_");

          const filename =
            `${String(i + 1).padStart(3, "0")}-${originalName}`;

          const guestFolder = (photo.guestName || "Invite-inconnu")
            .replace(/[\\/:*?"<>|]/g, "_");

          zip.folder(guestFolder).file(filename, blob);
          downloaded++;

        } catch (error) {
          console.error(
            "Photo non téléchargée :",
            photo.originalName,
            error
          );
        }
      }

      if (downloaded === 0) {
        throw new Error("Aucune photo n'a pu être téléchargée.");
      }

      message(status, "Création de l'archive ZIP…");

      const archive = await zip.generateAsync(
        { type: "blob" },
        (metadata) => {
          message(
            status,
            `Création du ZIP : ${Math.round(metadata.percent)} %`
          );
        }
      );

      const url = URL.createObjectURL(archive);
      const link = document.createElement("a");

      link.href = url;
      link.download = "photos-mariage-chloe-marin.zip";
      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 5000);

      message(
        status,
        `${downloaded} photo(s) ajoutée(s) à l'archive ZIP.` +
        (downloaded < state.photos.length
          ? ` ${state.photos.length - downloaded} photo(s) n'ont pas pu être téléchargées.`
          : ""),
        "success"
      );

    } catch (error) {
      message(status, error.message, "error");
    } finally {
      button.disabled = state.photos.length === 0;
    }
  });

})();
