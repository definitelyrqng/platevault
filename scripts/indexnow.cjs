// Tells Bing, Yandex and other IndexNow search engines about every URL in the sitemap.
// Usage: node scripts/indexnow.cjs   (the key file must already be live at https://www.platevault.app/<key>.txt)
const KEY = "e7fb87debbe0a9a8f60271ca33b34ff1";
const HOST = "www.platevault.app";

(async () => {
  const xml = await (await fetch(`https://${HOST}/sitemap.xml`)).text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));
  console.log(urls.length, "URLs in the sitemap");
  for (let i = 0; i < urls.length; i += 9000) {
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls.slice(i, i + 9000) }),
    });
    console.log("IndexNow:", res.status, res.statusText);
  }
})();
