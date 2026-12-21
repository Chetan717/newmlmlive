import { useEffect, useRef, useState, Fragment } from "react";
import { MessageCircle, Images } from "lucide-react";
import { toast } from "@heroui/react";
import {
  setReminder,
  whatsAppPreference,
  loadWhatsAppPreferences,
  setDesignPreference,
} from "../../services/whatsAppPreference";

const rows = [
  {
    key: "reminders",
    icon: MessageCircle,
    title: "Optional WhatsApp reminders",
    text: "Let MLMLIVE send me return-to-app reminders on WhatsApp after inactivity. Turn off here or reply STOP.",
  },
  {
    key: "enabled",
    icon: MessageCircle,
    title: "WhatsApp updates",
    text: "Get MLMLIVE account, profile, video-ready, payment, membership and expiry messages on your registered number.",
  },
  {
    key: "designs",
    icon: Images,
    title: "New templates on WhatsApp",
    text: "Get MLMLIVE promotional alerts about new designs on your registered WhatsApp number. Turn off here or reply STOP to stop all WhatsApp updates.",
  },
];
export default function WhatsAppPreference({ Row, Switch }) {
  const [value, setValue] = useState(null);
  const [pending, setPending] = useState("load");
  const lock = useRef(false);
  useEffect(() => {
    let here = true;
    loadWhatsAppPreferences()
      .then((v) => {
        if (here) setValue(v);
      })
      .catch(() => {})
      .finally(() => {
        if (here) setPending("");
      });
    return () => {
      here = false;
    };
  }, []);
  async function toggle(key, title) {
    if (lock.current || pending) return;
    lock.current = true;
    setPending(key);
    try {
      if (!value) {
        setValue(await loadWhatsAppPreferences());
        return;
      }
      const next =
        key === "reminders"
          ? await setReminder(!value.reminders)
          : key === "designs"
            ? await setDesignPreference(!value.designs)
            : await whatsAppPreference("set", { enabled: !value.enabled });
      setValue({ ...value, [key]: next });
      toast.success(title + (next ? " enabled." : " stopped."));
    } catch {
      setValue(null);
      toast.danger("Could not confirm WhatsApp preference. Tap to retry.");
    } finally {
      setPending("");
      lock.current = false;
    }
  }
  return rows.map(({ key, icon, title, text }) => {
    const change = () => toggle(key, title);
    return (
      <Fragment key={key}>
        <Row
          icon={icon}
          label={title}
          description={text}
          onClick={change}
          rightContent={
            pending === "load" || pending === key ? (
              <span role="status" className="text-xs">
                Loading…
              </span>
            ) : !value ? (
              <span className="text-sm text-blue-600">Retry</span>
            ) : (
              <Switch checked={value[key]} onChange={change} />
            )
          }
        />
        <div className="ml-12 h-px bg-[#e7eaf0]" />
      </Fragment>
    );
  });
}
