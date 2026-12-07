// DevTools entry point
localizeDocument();
chrome.devtools.panels.create(
  message("devtools_tab"),
  "icons/icon-monotone.svg",
  "panel.html",
  function(panel) {
    console.log("Location Override panel created");
  }
);
