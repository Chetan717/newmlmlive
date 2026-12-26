import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { EDIT_DESIGN, initialDetails, canDownloadDetails, profileOnly } from "../../utils/designFlow";
import { createPortal } from "react-dom";
import SalesExecutiveForm from "../mainform/components/SalesExecutiveForm";
import GestureHand from "./components/GestureHand";
import { recipientPrompt } from "./editorConfig/detailsSheet";
import "./posterDetails.css";

// MainEditor is already route-split. Keep its form in the same build so an
// open poster does not request a retired chunk on the first tap after deploy.
class FormBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    const { initial, onApply, onPreview } = this.props;
    if (!this.state.failed) return <SalesExecutiveForm {...this.props} />;

    // A preview can contain temporary blob URLs. Recover from the last
    // saved details, never the preview of a form that just unmounted.
    return (
      <section className="poster-sheet poster-load-error" role="alertdialog" aria-modal="true"
        aria-labelledby="poster-retry-title" aria-describedby="poster-retry-message">
        <div className="poster-sheet-head">
          <strong id="poster-retry-title">Couldn’t open details</strong>
          <button type="button" onClick={() => onApply(initial)}>Close</button>
        </div>
        <p id="poster-retry-message" className="p-4 text-sm">
          Your poster is still open. Try again with your last saved details.
        </p>
        <div className="poster-actions">
          <button type="button" autoFocus onClick={() => {
            onPreview(null);
            this.setState({ failed: false });
          }}>Try again</button>
        </div>
      </section>
    );
  }
}

// Keep the poster mounted at its normal size. The same viewport guard as the
// other app dialogs keeps the actions in reach when the keyboard opens.
export function DetailsForm(props) {
  useLayoutEffect(() => {
    const root = document.getElementById("root");
    const wasInert = root?.inert;
    const previous = document.activeElement;
    if (root) root.inert = true;
    return () => {
      if (root) root.inert = wasInert;
      if (previous?.isConnected) previous.focus?.({preventScroll:true});
    };
  }, []);

  return createPortal(
    <div className="poster-backdrop" data-keyboard-modal="">
      <FormBoundary {...props} />
    </div>,
    document.body,
  );
}

export function usePosterDetails({tile, profile, selected, profileImage, showMobile, disabled}) {
  const [applied, apply] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [draft, preview] = useState(null);
  const fallback = useMemo(() => initialDetails(tile, profile, selected), [tile, profile, selected]);
  const saved = applied || fallback;
  const data = sheet ? draft || sheet.initial : saved;
  const complete = canDownloadDetails(tile, saved, profileImage, showMobile);
  const personal = profileOnly(tile.type);
  const hasSalesForm = Boolean(tile.type) && !personal;
  function open(requested = false, field) {
    if (!hasSalesForm || disabled || !selected || sheet) return;
    setSheet({initial: field === "profile" ? {...saved,form:{...saved.form,tab:"self"}} : saved, requested});
  }
  function save(value) {
    // Keep the latest draft even if a previously complete field was cleared.
    apply(value);
    setSheet(null);
    preview(null);
  }
  useEffect(() => {
    if (!hasSalesForm) return;
    const edit = () => open(false);
    window.addEventListener(EDIT_DESIGN, edit);
    return () => window.removeEventListener(EDIT_DESIGN, edit);
  }, [hasSalesForm, disabled, selected, sheet, saved]);
  return {tile, personal, hasSalesForm, applied, data, saved, complete, open, sheet, preview, save};
}

// Both languages share one grid cell. Only the text moves, so the button
// stays tappable and its accessible name and description stay constant.
function HintLabel({ english, hindi, descriptionId }) {
  return (
    <span className="poster-hint-label">
      <span lang="en">{english}</span>
      <span lang="hi" id={descriptionId}>{hindi}</span>
    </span>
  );
}

// Use native buttons for the editor hints. They stay outside the exported canvas.
export function PosterHints({details, template:t, artwork, right, amount, award, portrait, hasPhoto,
  meetingLayout, plate, footer, scale}) {
  const id = React.useId();
  const anchor = (x,y,caption,hindi) => (
    <button type="button" className="poster-anchor" onClick={() => details.open()}
      aria-label={caption}
      aria-describedby={hindi ? id + "-photo" : undefined}
      style={{left:Math.max(9,Math.min(91,x/3.2))+"%",top:Math.max(8,Math.min(92,y/3.2))+"%"}}>
      <GestureHand/>
      {caption && <span className="poster-callout">
        {hindi ? <HintLabel english={caption} hindi={hindi} descriptionId={id + "-photo"} /> : caption}
      </span>}
    </button>
  );
  if (!details.hasSalesForm) return null;
  const amountLabel = t.isAchievement ? "Add Your Price" : "Add Your Amount";
  const premium = t.Template_Type === "Bonanza_Premium";
  const px = premium ? (right ? 241 : 79) : t.isAchievement ? 158 : portrait.x + portrait.width/2;
  const py = t.isMeeting ? 207 : premium || t.isAchievementB ? 197 : t.isAchievement ? 178 : 175;
  const recipient = recipientPrompt({ template:t, artwork, right, data:details.data, meetingLayout, plate, footer });
  // Leave room for the pointer above the amount on the compact layouts.
  const amountY = recipient && (t.isIncome || t.isClosing)
    ? 163 : artwork.amount.y + artwork.amount.digitHeight / 2;
  const percent = units => (units / 3.2) + "%";
  return <>
    {!hasPhoto && anchor(px,py,"Add Your Photo","अपनी फ़ोटो जोड़ें")}
    {recipient && <>
      {recipient.fields.map(field => (
        <button key={field.label} type="button" className="poster-field" aria-label={field.label}
          onClick={() => details.open()} style={{
            left:percent(field.x), top:percent(field.y), width:percent(field.width), height:percent(field.height),
          }} />
      ))}
      <button type="button" className="poster-recipient" aria-label="Edit name and details"
        onClick={() => details.open()} style={{
          left:percent(recipient.x), top:percent(recipient.top), fontSize:recipient.size * scale,
        }}>
        <GestureHand />
      </button>
    </>}
    {t.isAchievementB && !award && anchor(right?95:225,169,"Add Your Achievement")}
    {artwork.showAmount && !amount && !premium &&
      <button type="button" className="poster-amount" onClick={() => details.open()}
        aria-label={amountLabel} aria-describedby={t.isAchievement ? undefined : id + "-amount"}
        style={{
          left:Math.max(20,Math.min(80,(artwork.amount.startX+65)/3.2))+"%",
          top:percent(amountY)}}>
        {t.isAchievement ? amountLabel :
          <HintLabel english={amountLabel} hindi="राशि दर्ज करें" descriptionId={id + "-amount"} />}
      </button>}
  </>;
}
