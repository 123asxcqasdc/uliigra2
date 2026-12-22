// Keep existing bookmarks, including article IDs and file codes.
const target = new URL(document.getElementById('new-address').href);
target.search = location.search;
target.hash = location.hash;
location.replace(target.href);
