/* Old homepage bookmarks link to the same content on its new page. */
(function () {
  var pages = {
    research: ["research-h", "sed-explorer", "sed-svg", "sed-svg-title", "t-wd", "t-wd-out", "t-ms", "t-ms-out", "sed-summary", "share-fuv", "share-g", "crossover", "interests-h"],
    projects: ["projects-h"],
    teaching: ["teaching-h"],
    publications: ["pubs-h"],
    outreach: ["outreach-h", "facts", "facts-h", "fact-grid", "news-h", "news-updated", "news-list", "news-credit"],
    blog: ["blog-h", "post-grid"],
    education: ["edu-h", "skills"],
    contact: ["contact-h"]
  };

  function followSectionLink() {
    var id = window.location.hash.slice(1);
    if (!id) return;
    var page = Object.keys(pages).find(function (name) {
      return name === id || pages[name].indexOf(id) !== -1;
    });
    if (page) window.location.replace(page + ".html" + (id === page ? "" : "#" + id));
  }

  followSectionLink();
  window.addEventListener("hashchange", followSectionLink);
})();
