// Static dashboard: renders board.json with no network.
fetch("board.json").then((r) => r.json()).then((data) => {
  const rows = data.rows;
  document.getElementById("meta").textContent =
    `${rows.length} protocols without a token, ranked by implied launch value. Generated ${data.generatedAt}.`;
  const cats = [...new Set(rows.map((r) => r.category))].sort();
  const sel = document.getElementById("cat");
  cats.forEach((c) => { const o = document.createElement("option"); o.value = c; o.textContent = c; sel.appendChild(o); });
  const fmt = (n) => "$" + n.toLocaleString();
  function render() {
    const q = document.getElementById("q").value.toLowerCase();
    const cat = sel.value;
    const tb = document.getElementById("rows");
    tb.innerHTML = "";
    rows.filter((r) => (!cat || r.category === cat) && (!q || (r.name + r.category).toLowerCase().includes(q)))
      .forEach((r) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td>${r.rank}</td><td><a href="#" data-slug="${r.slug}">${r.name}</a></td><td>${r.category}</td><td>${fmt(r.tvl)}</td><td>${fmt(r.impliedValue)}</td><td>${r.chains.join(", ")}</td>`;
        tr.querySelector("a").onclick = (e) => { e.preventDefault(); show(r); };
        tb.appendChild(tr);
      });
  }
  function show(r) {
    const d = document.getElementById("detail");
    d.style.display = "block";
    d.innerHTML = `<h2>${r.name} (#${r.rank})</h2><p>Category: ${r.category} · TVL: ${fmt(r.tvl)} · Implied launch value: ${fmt(r.impliedValue)} · Chains: ${r.chains.join(", ")}</p><h3>Farm plan</h3><ol>${r.farmPlan.map((s) => `<li>${s}</li>`).join("")}</ol>`;
  }
  document.getElementById("q").oninput = render;
  sel.onchange = render;
  render();
});
