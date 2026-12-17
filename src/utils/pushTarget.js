const id = s => typeof s === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(s);
export function pushTarget(search) {
  const query = new URLSearchParams(search);
  const template = query.get("pushTemplate"), graphic = query.get("pushGraphic");
  if (!id(template) || !id(graphic)) return null;
  const type = query.get("pushType"), mainType = query.get("pushMain");
  return id(type) && ["General", "MLM"].includes(mainType) ? { template, graphic, type, mainType } : { template, graphic };
}
export async function matchPushDesign(template, target, companyId) {
  if (!template || template.id !== target.template || template.Active !== true ||
      template.Launched !== true || !["General", "MLM"].includes(template.MainType) ||
      !template.SelectType || !Array.isArray(template.GraphicsLink)) return null;
  if (target.type && (template.SelectType !== target.type || template.MainType !== target.mainType)) return null;
  if (template.MainType === "MLM" && (!companyId || template.Company !== companyId)) return null;
  const valid = template.GraphicsLink.filter(g => g && String(g.active).toLowerCase() !== "false" &&
    (g.url || g.backgroundVideoUrl));
  for (const graphic of valid) {
    let key = String(graphic.qualityId || graphic.id || "");
    if (!id(key)) {
      const bytes = new TextEncoder().encode(graphic.url || graphic.backgroundVideoUrl);
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      key = Array.from(new Uint8Array(digest).slice(0, 12), b => b.toString(16).padStart(2, "0")).join("");
    }
    if (key !== target.graphic) continue;
    return { template: { ...template, GraphicsLink: valid, type: template.SelectType },
      selectedGraphic: graphic, companyId };
  }
  return null;
}
