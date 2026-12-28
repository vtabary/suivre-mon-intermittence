import { useQuery } from '@tanstack/react-query';
import { FormError } from '@/components/form';
import { FormDrawer } from '@/components/form-drawer';
import { LegalNoticeForm } from '@/components/legal-notice-form';
import { Loading } from '@/layout/loading';
import { describeError } from '@/lib/api';
import { adminPath, legalNoticeQuery } from '@/lib/legal-notice';

/** Changes the legal notice, over the administration page. */
export function LegalNoticeDrawer() {
  const { data, error } = useQuery(legalNoticeQuery);
  return (
    <FormDrawer title="Modifier les mentions légales" parent={adminPath}>
      {(close) => {
        if (data) return <LegalNoticeForm notice={data} onClose={close} />;
        return error ? <FormError>{describeError(error)}</FormError> : <Loading />;
      }}
    </FormDrawer>
  );
}
