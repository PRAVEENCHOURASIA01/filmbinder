// Set the paper color before styles load, even on a shared URL.
try {
  if (localStorage.getItem("filmbinder-theme") === "dark")
    document.documentElement.dataset.theme = "dark";
} catch {}
