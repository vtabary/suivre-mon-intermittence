import { CopyIcon } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface CopyFieldProps {
  label: string;
  value: string;
}

/** Text to copy elsewhere. */
export function CopyField({ label, value }: CopyFieldProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setMessage('Copié.');
    } catch {
      // Browsers only give access to the clipboard over HTTPS or on the local machine.
      input.current?.select();
      setMessage('La copie automatique est impossible ici : copiez le texte sélectionné.');
    }
  }

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Input
          ref={input}
          id={id}
          readOnly
          className="h-11"
          value={value}
          onFocus={(event) => {
            event.currentTarget.select();
          }}
        />
        <Button type="button" className="h-11" onClick={() => void copy()}>
          <CopyIcon />
          Copier
        </Button>
      </div>
      <p role="status" className="text-sm text-muted-foreground">
        {message}
      </p>
    </div>
  );
}
