import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useTranslation } from "./use-language";

export function PasswordInput(props: ComponentProps<typeof Input>) {
  const [visible, setVisible] = useState(false);
  const tr = useTranslation();
  return <span className="password-input">
    <Input {...props} type={visible ? "text" : "password"} />
    <button type="button" className="password-toggle" aria-label={tr(visible ? "Ocultar palavra-passe" : "Mostrar palavra-passe")} aria-pressed={visible} onClick={() => setVisible(!visible)}>
      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  </span>;
}