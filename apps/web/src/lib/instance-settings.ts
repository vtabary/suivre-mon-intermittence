import type { InstanceSettings } from '@smi/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { instanceSettingsQuery, updateInstanceSettings } from '@/lib/administration';
import { signInOptionsQuery } from '@/lib/session';

/** Reads the settings of the instance, and gives the properties of the switch of each one. */
export function useInstanceSettings() {
  const client = useQueryClient();
  const settings = useQuery(instanceSettingsQuery);
  const update = useMutation({
    mutationFn: updateInstanceSettings,
    onSuccess: (saved) => {
      client.setQueryData(instanceSettingsQuery.queryKey, saved);
      return client.invalidateQueries({ queryKey: signInOptionsQuery.queryKey });
    },
  });
  const setting = (name: keyof InstanceSettings) => ({
    checked: settings.data?.[name] ?? false,
    disabled: !settings.data || update.isPending,
    onCheckedChange: (checked: boolean) => {
      if (settings.data) update.mutate({ ...settings.data, [name]: checked });
    },
  });
  return { setting, error: update.error ?? settings.error };
}
