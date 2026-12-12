import { useEffect, useRef, useState } from "react";
import { Modal } from "@heroui/react";
import { Trash2 } from "lucide-react";
import { useNavigate } from "react-router";
import { useAppLanguage } from "../../../i18n/AppLanguageContext";
import { getAuthErrorMessage } from "../../../services/authService";
import { confirmAccountDeletion } from "../../../services/accountDeletion";
import { getUser } from "../../../utils/authStorage";

function DeleteAcc({ show, setDeleteAcc }) {
  const navigate = useNavigate();
  const { t } = useAppLanguage();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const busy = useRef(false);
  const input = useRef(null);
  const owner = useRef(null);

  useEffect(() => {
    if (!show) return;
    owner.current = getUser()?.uid;
    const onBack = event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!busy.current) {
        setPin("");
        setError("");
        setDeleteAcc(false);
      }
    };
    window.addEventListener("webviewBackPressed", onBack, true);
    return () => window.removeEventListener("webviewBackPressed", onBack, true);
  }, [show, setDeleteAcc]);

  function onClose() {
    if (busy.current) return;
    setPin("");
    setError("");
    setDeleteAcc(false);
  }

  async function onDeleteAccount() {
    if (busy.current || !/^\d{4}$/.test(pin)) return;
    if (!owner.current || getUser()?.uid !== owner.current) {
      setError(t("Session changed. Please sign in again."));
      setPin("");
      return;
    }
    busy.current = true;
    setLoading(true);
    input.current?.blur();
    setError("");
    const submittedPin = pin;
    setPin("");
    try {
      const confirmed = await confirmAccountDeletion(owner.current, submittedPin);
      if (confirmed) {
        navigate("/signup", { replace: true });
        return;
      }
      setError(t("Session changed. Please sign in again."));
    } catch (err) {
      setError(t(getAuthErrorMessage(err)));
    }
    busy.current = false;
    setLoading(false);
    requestAnimationFrame(() => input.current?.focus());
  }

  return (
    <Modal isOpen={show} onOpenChange={open => { if (!open) onClose(); }}>
      <Modal.Backdrop isDismissable={!loading} isKeyboardDismissDisabled={loading}>
        <Modal.Container placement="center">
          <Modal.Dialog className="max-w-[370px]">
            <Modal.Header className="flex flex-col items-center gap-3 text-center">
              <span className="grid size-12 place-items-center rounded-full bg-red-50 text-[#dc2834] dark:bg-red-500/15">
                <Trash2 className="size-6" aria-hidden="true" />
              </span>
              <Modal.Heading className="text-lg font-bold">{t("Delete my account")}</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="text-center">
              <p id="delete-account-description" className="text-sm leading-5 text-muted-foreground">
                {t("Enter your 4-digit PIN to permanently delete your MLMLIVE account.")}
              </p>
              <input ref={input} type="password" inputMode="numeric" autoComplete="off"
                maxLength={4} value={pin} disabled={loading} aria-label="PIN"
                aria-invalid={!!error} aria-describedby="delete-account-description"
                onChange={e => { setPin(e.target.value.replace(/\D/g, "").slice(0, 4)); setError(""); }}
                className="mx-auto mt-3 block h-14 w-[208px] max-w-full rounded-[14px] border border-gray-300 bg-transparent pl-[0.65em] text-center text-2xl tracking-[0.65em] text-foreground outline-none focus:border-[#2f80ea] focus:ring-2 focus:ring-blue-500/20 dark:border-white/25"
              />
              {error && <p role="alert" data-no-ui-translate="true" className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
            </Modal.Body>
            <Modal.Footer className="flex flex-col gap-2">
              <button type="button" onMouseDown={event => event.preventDefault()}
                onClick={onDeleteAccount} disabled={loading || pin.length !== 4}
                aria-busy={loading} aria-label={loading ? t("Deleting...") : t("Delete my account")}
                className="flex min-h-12 w-full touch-manipulation items-center justify-center gap-2 rounded-[14px] bg-[#d92531] px-3 py-3 text-[15px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 aria-busy:opacity-100">
                {loading && <span aria-hidden="true" className="size-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
                <span role="status" data-no-ui-translate="true">{loading ? t("Deleting...") : t("Delete my account")}</span>
              </button>
              <button type="button" onClick={onClose} disabled={loading}
                className="min-h-12 w-full rounded-[14px] border border-gray-300 text-sm font-semibold text-foreground disabled:opacity-50 dark:border-white/25">
                {t("Cancel")}
              </button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

export default DeleteAcc;
