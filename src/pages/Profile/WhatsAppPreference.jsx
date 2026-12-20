import { useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import { toast } from "@heroui/react";
import { whatsAppPreference } from "../../services/whatsAppPreference";

export default function WhatsAppPreference({ Row, Switch }) {
  const [value, setValue] = useState(null);
  const [pending, setPending] = useState(true);
  const lock = useRef(false);
  useEffect(() => {
    let here = true;
    whatsAppPreference("get")
      .then((v) => {
        if (here) setValue(v);
      })
      .catch(() => {})
      .finally(() => {
        if (here) setPending(false);
      });
    return () => {
      here = false;
    };
  }, []);
  async function toggle() {
    if (lock.current || pending) return;
    lock.current = true;
    setPending(true);
    try {
      const next =
        value === null
          ? await whatsAppPreference("get")
          : await whatsAppPreference("set", { enabled: !value });
      setValue(next);
      if (value !== null)
        toast.success(next ? "WhatsApp updates enabled." : "WhatsApp updates stopped.");
    } catch {
      setValue(null);
      toast.danger("Could not confirm WhatsApp preference. Tap to retry.");
    } finally {
      setPending(false);
      lock.current = false;
    }
  }
  return (
    <>
      <Row
        icon={MessageCircle}
        label="WhatsApp updates"
        onClick={toggle}
        description="Get MLMLIVE account, company profile, membership and expiry messages on your registered number. Turn off here or reply STOP."
        rightContent={
          pending ? (
            <span role="status" className="text-xs">
              Loading…
            </span>
          ) : value === null ? (
            <span className="text-sm text-blue-600">Retry</span>
          ) : (
            <Switch checked={value} onChange={toggle} />
          )
        }
      />
      <div className="ml-12 h-px bg-[#e7eaf0]" />
    </>
  );
}
