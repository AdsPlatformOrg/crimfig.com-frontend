const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm"),
  ts = require("typescript");
const root = path.resolve(__dirname, "../../../");
function compile(file, imports = {}, globals = {}) {
  const exports = {};
  const result = ts.transpileModule(
    fs.readFileSync(path.join(root, file), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.React,
        esModuleInterop: true,
      },
      reportDiagnostics: true,
    },
  );
  assert.equal(
    (result.diagnostics || []).filter(
      (d) => d.category === ts.DiagnosticCategory.Error,
    ).length,
    0,
  );
  vm.runInNewContext(result.outputText, {
    exports,
    require: (n) => imports[n] || {},
    ...globals,
  });
  return exports;
}
const format = compile("web/ads/src/lib/cfig-format.ts");
const icons = { "lucide-react": new Proxy({}, { get: (_, key) => key }) };
const navigation = compile("web/ads/src/lib/workspace-navigation.ts", {
  ...icons,
  "../../../../shared/ui/frame/admin-menu": compile("shared/ui/frame/admin-menu.ts", icons),
});
test("reward navigation requires financial grants and remains workspace-specific", () => {
  const links = (items) =>
    items.flatMap((i) => [i.href, ...(i.tabs || []).map((c) => c.href)]);
  assert.ok(
    !links(navigation.workspaceNavigation("admin", ["moderation"])).includes(
      "/admin/rewards/cfig",
    ),
  );
  assert.ok(
    links(navigation.workspaceNavigation("admin", ["admin_cfig"])).includes(
      "/admin/rewards/cfig",
    ),
  );
  assert.ok(
    links(navigation.workspaceNavigation("promoter")).includes(
      "/publisher/rewards",
    ),
  );
  assert.ok(
    !links(navigation.workspaceNavigation("advertiser")).includes(
      "/publisher/rewards",
    ),
  );
});
const text = (n) =>
  n == null
    ? ""
    : typeof n.type === "function"
      ? text(n.type(n.props))
      : typeof n === "string" || typeof n === "number"
      ? String(n)
      : Array.isArray(n)
        ? n.map(text).join(" ")
        : (n.children || []).map(text).join(" ");
function mount(mode, request, component = "view") {
  let cursor = 0,
    tree;
  const states = [],
    effects = [];
  const react = {
    createElement: (type, props, ...children) => ({
      type,
      props: props || {},
      children: props && "variant" in props && "title" in props ? [props.title, ...children, props.action] : children,
    }),
    useState(initial) {
      const i = cursor++;
      if (!(i in states)) states[i] = initial;
      return [
        states[i],
        (v) => (states[i] = typeof v === "function" ? v(states[i]) : v),
      ];
    },
    useRef(initial) {
      const i = cursor++;
      return states[i] || (states[i] = { current: initial });
    },
    useCallback(fn, deps) {
      const i = cursor++;
      if (!states[i] || deps.some((d, j) => d !== states[i].deps[j]))
        states[i] = { deps, fn };
      return states[i].fn;
    },
    useEffect(fn, deps) {
      const i = cursor++;
      if (!states[i] || deps.some((d, j) => d !== states[i].deps[j])) {
        states[i]?.cleanup?.();
        states[i] = { deps };
        effects.push(() => (states[i].cleanup = fn()));
      }
    },
  };
  const generic = new Proxy({}, { get: (_, k) => k });
  const compiled = compile(
    component === "controls"
      ? "web/ads/src/components/console/CfigFundedControls.tsx"
      : mode === "promoter"
        ? "web/ads/src/components/console/PromoterRewards.tsx"
        : "web/ads/src/components/console/CfigRewardsView.tsx",
    {
      react: react,
      "next/link": { __esModule: true, default: "Link" },
      "@/lib/session": { sessionFetch: request },
      "@/lib/cfig-format": format,
      "@/lib/campaigns-api": { loadWebsites: async () => [] },
      "../../../../../shared/ui/origins": { ecosystemOrigin: () => "https://billing.example.test" },
      "lucide-react": generic,
      "../ui": generic,
      "./CfigFundedControls": { CfigFundedControls: "CfigFundedControls" },
      "./ConsequentialConfirmDialog": { ConsequentialConfirmDialog: "ConfirmDialog" },
      "../../../../../shared/ui/reason/optionalReason": compile("shared/ui/reason/optionalReason.ts"),
    },
    { React: react, process: { env: {} }, URL, crypto: { randomUUID: () => "test-request" } },
  );
  const Component =
    component === "controls"
      ? compiled.CfigFundedControls
      : mode === "promoter" ? compiled.PromoterRewards : compiled.CfigRewardsView;
  const api = {
    render() {
      cursor = 0;
      tree = Component({ mode });
      if (mode !== "promoter" && component === "view" && typeof tree.type === "function") {
        tree = tree.type(tree.props);
      }
      while (effects.length) effects.shift()();
      return tree;
    },
    async settle() {
      await new Promise(setImmediate);
      return this.render();
    },
    text() {
      return text(tree);
    },
    nodes() {
      const found = [];
      function walk(n) {
        if (Array.isArray(n)) return n.forEach(walk);
        if (n && typeof n === "object") {
          found.push(n);
          (n.children || []).forEach(walk);
        }
      }
      walk(tree);
      return found;
    },
  };
  api.render();
  return api;
}
const response = (data) => ({ ok: true, json: async () => ({ data }) });
const summary = {
  earningEnabled: false,
  housePolicy: {
    policyVersion: "CFIG-HOUSE-REWARDS-v1.0.0",
    impressionsPerCfig: 5000,
    clicksPerCfig: 25,
    dailyCapApprovedCfig: 10,
    monthlyCapPerPromoterCfig: 100,
    monthlyBudgetUsdCents: 5000,
    maxOutstandingUsdCents: 10000,
  },
  balances: { pending: "0", available: "0", invalid: "0", converted: "0" },
};
test("unavailable rewards are an error, never fabricated zero balances or success", async () => {
  const ui = mount("promoter", async () => ({
    ok: false,
    status: 503,
    json: async () => ({ message: "Evidence unavailable" }),
  }));
  await ui.settle();
  assert.match(ui.text(), /Unavailable/);
  assert.doesNotMatch(ui.text(), /0 \$cfig/);
});
test("unknown and malformed amounts never become cash or zero", () => {
  assert.equal(format.formatCfig(undefined), "Unavailable");
  assert.equal(format.formatCfig("-1"), "Unavailable");
  assert.equal(format.formatCfig("1.25"), "Unavailable");
});
test("publisher page reads owner endpoints only and leaves conversion disabled", async () => {
  const calls = [];
  const ui = mount("promoter", async (url) => {
    calls.push(url);
    return response(
      url.endsWith("/badges")
        ? {
            houseImpressions: { progress: "0", thresholds: [100] },
            houseClicks: { progress: "0", thresholds: [10] },
          }
        : url.includes("transactions") || url.includes("allocations")
          ? { items: [], hasNext: false }
          : summary,
    );
  });
  await ui.settle();
  assert.equal(calls.length, 4);
  assert.ok(calls.every(u => u.startsWith("/api/v1/promoter/rewards/cfig") || u === "/api/v1/ads/billing/rewards/me"));
  assert.match(ui.text(), /0 \$cfig/);
  assert.match(ui.text(), /Not started yet/);
  assert.doesNotMatch(ui.text(), /Earning is on|Earning paused|conver|fund|redeem|withdrawal|cohort/i);
  assert.match(ui.text(), /Get your website ready/);
  assert.match(ui.text(), /Add website/);
});
test("fixed precision retains fractional and large integers without floating point", () => {
  assert.equal(format.formatCfig("0"), "0 $cfig");
  assert.equal(format.formatCfig("1000001"), "1.000001 $cfig");
  assert.equal(
    format.formatCfig("9007199254740993000000"),
    "9,007,199,254,740,993 $cfig",
  );
});
test("empty policy list is honest and business rates are not prefilled", async () => {
  const ui = mount("policies", async (url) =>
    response(
      url.endsWith("/policies")
        ? []
        : url.includes("transactions") || url.includes("allocations")
          ? { items: [], hasNext: false }
          : summary,
    ),
  );
  await ui.settle();
  assert.match(ui.text(), /No policies proposed/);
  const inputs = ui.nodes().filter((n) => n.type === "Input");
  assert.equal(inputs.length, 2);
  assert.ok(inputs.every((n) => n.props.value === ""));
});

test("ownership verification and suitability approval remain distinct; testing cannot earn and overdue verified proof stands", () => {
  const at = Date.parse("2026-11-01T00:00Z"),
    site = {
      verificationStatus: "verified",
      verificationExpiresAt: "2026-11-02T00:00Z",
      policyStatus: "testing",
    };
  assert.match(format.houseRewardEligibility(site, at), /earns no \$cfig/);
  assert.match(
    format.houseRewardEligibility({ ...site, policyStatus: "approved" }, at),
    /eligible promo ad views and clicks can earn/,
  );
  assert.match(
    format.houseRewardEligibility(
      {
        ...site,
        policyStatus: "approved",
        verificationExpiresAt: "2026-10-31",
      },
      at,
    ),
    /eligible promo ad views and clicks can earn/,
  );
  assert.match(
    format.houseRewardEligibility(
      { ...site, policyStatus: "pending_approval" },
      at,
    ),
    /waiting for approval/,
  );
});
test("House badge progress remains visible when monetary earning is zero and conversion stays disabled", async () => {
  const ui = mount("promoter", async (url) =>
    response(
      url.endsWith("/badges")
        ? {
            houseImpressions: { progress: "100", thresholds: [100, 500] },
            houseClicks: { progress: "10", thresholds: [10, 50] },
          }
        : url.includes("transactions") || url.includes("allocations")
          ? { items: [], hasNext: false }
          : summary,
    ),
  );
  await ui.settle();
  assert.match(ui.text(), /Ad view milestones/);
  assert.match(ui.text(), /Ad click milestones/);
  assert.match(ui.text(), /Reached/);
  assert.match(ui.text(), /0 \$cfig/);
});

test("historical House awards and qualification dates survive prospective thresholds", async () => {
  const ui = mount("promoter", async (url) =>
    response(
      url.endsWith("/badges")
        ? {
            houseImpressions: { progress: "0", thresholds: [500] },
            houseClicks: { progress: "0", thresholds: [50] },
            achievements: [
              {
                badge_key: "house_impression_100",
                badge_title: "House Impression · Tier 1",
                achieved_at: "2026-11-05T00:00:00Z",
              },
            ],
          }
        : url.includes("transactions") || url.includes("allocations")
          ? { items: [], hasNext: false }
          : summary,
    ),
  );
  await ui.settle();
  assert.match(ui.text(), /Earned badges/);
  assert.match(ui.text(), /Promo Impression/);
});

test("staff can inspect exact partial allocations and exclusion reasons", async () => {
  const ui = mount("policies", async url => response(
    url.endsWith("/policies") ? [] :
    url.includes("allocations") ? { items: [{
      event_id: "source", day: "2026-11-01", metric: "click", outcome: "MONTHLY_GLOBAL_CAP",
      entitled: "40000", allocated: "1", badge_eligible: true,
    }], hasNext: false } :
    url.includes("transactions") ? { items: [], hasNext: false } : summary,
  ));
  await ui.settle();
  assert.match(ui.text(), /MONTHLY_GLOBAL_CAP/);
  assert.match(ui.text(), /0.000001 \$cfig/);
  assert.match(ui.text(), /0.04 \$cfig/);
});

test("a refresh celebrates an available points award once and ignores pending entries", async () => {
  let rows = [{ id: "old", deltaPoints: 1, state: "available", createdAt: "2026-11-20T00:00:00Z" }];
  const ui = mount("promoter", async url => {
    if (url.endsWith("/rewards/me")) return {
      ok: true, json: async () => ({ availablePoints: 1, pendingPoints: 0, badges: [], recentLedger: rows }),
    };
    if (url.endsWith("/badges")) return response({ achievements: [] });
    if (url.includes("/transactions")) return response({ items: [] });
    return response(summary);
  });
  await ui.settle();
  assert.doesNotMatch(ui.text(), /New points are available/);
  const refresh = async () => {
    ui.nodes().find(n => n.type === "Button" && text(n) === "Refresh").props.onClick();
    ui.render();
    await ui.settle();
  };
  rows = [{ id: "pending", deltaPoints: 1, state: "pending", createdAt: "2026-11-21T00:00:00Z" }, ...rows];
  await refresh();
  assert.doesNotMatch(ui.text(), /New points are available/);
  rows = [{ id: "cleared", deltaPoints: 1, state: "available", createdAt: "2026-11-21T01:00:00Z" }, ...rows];
  await refresh();
  assert.match(ui.text(), /New points are available/);
  await refresh();
  assert.doesNotMatch(ui.text(), /New points are available/);
});

test("conversion input rejects rounding, negatives and exponents", () => {
  for (const value of ["0", "-1", "1e2", "01", "1.0000001", "NaN", ""])
    assert.equal(format.parseCfig(value), null);
  assert.equal(format.parseCfig("100.000001"), "100000001");
});
test("funding authority errors remain unavailable, never converted into a funded balance", async () => {
  const ui = mount(
    "reserve",
    async () => ({
      ok: false,
      status: 503,
      json: async () => ({ message: "Backing requires reconciliation" }),
    }),
    "controls",
  );
  await ui.settle();
  assert.match(ui.text(), /Backing requires reconciliation/);
  assert.doesNotMatch(ui.text(), /points issued/);
});
test("disabled conversion cannot send a mutation even when its handler is invoked", async () => {
  const calls = [];
  const ui = mount(
    "promoter",
    async (url, options) => {
      calls.push({ url, options });
      return response({
        conversionEnabled: false,
        cohorts: [],
        minimumPoints: 1,
        monthlyMaximumPoints: 100,
      });
    },
    "controls",
  );
  await ui.settle();
  const button = ui
    .nodes()
    .find((n) => n.type === "Button" && text(n) === "Conversion unavailable");
  assert.equal(button.props.disabled, true);
  await button.props.onClick();
  await ui.settle();
  assert.equal(calls.filter((c) => c.options?.method === "POST").length, 0);
});
test("unconfirmed conversion retries keep one identity and do not show false success", async () => {
  const writes = [];
  const cohort = {
    allocationId: "allocation",
    policyId: "policy",
    availableMicroCfig: "200000000",
    cfigPerPoint: "100",
    termsVersion: "original-v1",
  };
  const ui = mount(
    "promoter",
    async (url, options) => {
      if (options?.method === "POST") {
        writes.push(JSON.parse(options.body));
        return {
          ok: false,
          status: 503,
          json: async () => ({ message: "Outcome unconfirmed" }),
        };
      }
      return response({
        conversionEnabled: true,
        cohorts: [cohort],
        minimumPoints: 1,
        monthlyMaximumPoints: 100,
      });
    },
    "controls",
  );
  await ui.settle();
  ui.nodes()
    .find((n) => n.type === "Button" && text(n).includes("original-v1"))
    .props.onClick();
  ui.nodes()
    .find((n) => n.type === "Input")
    .props.onChange({ target: { value: "100" } });
  ui.render();
  await ui
    .nodes()
    .find((n) => n.type === "Button" && text(n) === "Convert cleared $cfig")
    .props.onClick();
  await ui.settle();
  assert.match(ui.text(), /Outcome unconfirmed/);
  assert.doesNotMatch(ui.text(), /points issued/);
  await ui
    .nodes()
    .find((n) => n.type === "Button" && text(n) === "Convert cleared $cfig")
    .props.onClick();
  await ui.settle();
  assert.equal(writes.length, 2);
  assert.equal(writes[0].requestId, writes[1].requestId);
  assert.equal(writes[0].microCfig, "100000000");
  assert.ok(ui.nodes().find((n) => n.type === "Input").props.disabled);
});
test("successful conversion reports actual issued points and exact residual", async () => {
  const cohort = {
    allocationId: "allocation",
    policyId: "policy",
    availableMicroCfig: "200000000",
    cfigPerPoint: "100",
    termsVersion: "original-v1",
  };
  const ui = mount(
    "promoter",
    async (url, options) =>
      response(
        options?.method === "POST"
          ? {
              id: "receipt",
              points: "1",
              debitedMicroCfig: "100000000",
              residualMicroCfig: "99999999",
            }
          : {
              conversionEnabled: true,
              cohorts: [cohort],
              minimumPoints: 1,
              monthlyMaximumPoints: 100,
            },
      ),
    "controls",
  );
  await ui.settle();
  ui.nodes()
    .find((n) => n.type === "Button" && text(n).includes("original-v1"))
    .props.onClick();
  ui.nodes()
    .find((n) => n.type === "Input")
    .props.onChange({ target: { value: "199.999999" } });
  ui.render();
  await ui
    .nodes()
    .find((n) => n.type === "Button" && text(n) === "Convert cleared $cfig")
    .props.onClick();
  await ui.settle();
  assert.match(ui.text(), /1\s+funded points issued/);
  assert.match(ui.text(), /99.999999 \$cfig/);
  assert.match(ui.text(), /receipt/);
});

test('disabled funding controls cannot propose or attest cash',async()=>{const writes=[];const ui=mount('reserve',async(url,options)=>{if(options?.method==='POST')writes.push(options);return response({enabled:{funding:false},allocations:[],issues:[],reconciliations:[]});},'controls');await ui.settle();for(const label of ['Prepare source reconciliation','Propose backed allocation']){const button=ui.nodes().find(n=>n.type==='Button'&&text(n)===label);assert.equal(button.props.disabled,true);await button.props.onClick();}assert.equal(writes.length,0);assert.match(ui.text(),/cannot deposit money or issue points/);});
test('source reconciliation submits identifiers and evidence without an invented amount',async()=>{const writes=[];const data={enabled:{funding:true},allocations:[],issues:[],reconciliations:[]};const ui=mount('reserve',async(url,options)=>{if(options?.method==='POST'){writes.push({url,body:JSON.parse(options.body)});return response({id:'review-id',status:'awaiting_independent_reconciliation'});}return response(data);},'controls');await ui.settle();const inputs=ui.nodes().filter(n=>n.type==='Input');['ledger-id','Independent bank evidence reference','2026-11-10T00:00:00Z'].forEach((value,i)=>inputs[i].props.onChange({target:{value}}));ui.render();await ui.nodes().find(n=>n.type==='Button'&&text(n)==='Prepare source reconciliation').props.onClick();await ui.settle();assert.equal(writes.length,1);assert.match(writes[0].url,/reconciliations$/);assert.equal(writes[0].body.sourceId,'ledger-id');assert.equal(writes[0].body.amountCents,undefined);assert.equal(writes[0].body.kind,'backing');assert.match(ui.text(),/awaiting_independent_reconciliation/);});
test("closing a day asks once more, needs no reason, and sends nothing if cancelled", async () => {
  const writes = [];
  const ui = mount("admin", async (url, options) => {
    if (options?.method === "POST") {
      writes.push({ url, body: JSON.parse(options.body) });
      return response({});
    }
    return response(
      /policies|finalizations/.test(url) ? []
        : /transactions|allocations|reviews/.test(url) ? { items: [], hasNext: false }
          : { ...summary, earningEnabled: true },
    );
  });
  await ui.settle();
  assert.match(ui.text(), /Reason \(optional\)/);
  const dialog = () => ui.nodes().find((n) => n.type === "ConfirmDialog");
  const close = () => {
    ui.nodes().find((n) => n.type === "Input" && n.props.type === "date").props.onChange({ target: { value: "2027-01-01" } });
    ui.render();
    ui.nodes().find((n) => n.type === "form").props.onSubmit({ preventDefault() {} });
    ui.render();
  };
  close();
  assert.equal(dialog().props.open, true);
  assert.match(dialog().props.description, /cannot be opened again/);
  assert.equal(writes.length, 0);
  dialog().props.onOpenChange(false);
  ui.render();
  assert.equal(dialog().props.open, false);
  assert.equal(writes.length, 0);
  close();
  await dialog().props.onConfirm();
  await ui.settle();
  assert.equal(writes.length, 1);
  assert.match(writes[0].url, /finalizations\/2027-01-01$/);
  assert.equal(writes[0].body.reason, "No reason given");
  assert.equal(dialog().props.open, false);
});
