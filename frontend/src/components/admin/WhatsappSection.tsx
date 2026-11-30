'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, QrCode, Smartphone, Unplug } from 'lucide-react';
import { adminApi } from '@/lib/admin-api';
import { alertError, button, chip } from '@/lib/ui';
import { LoadState, SectionHeader, useAdminResource, useErrorHandler } from './shared';

const POLL_MS = 5_000;

const STATE_LABEL: Record<string, string> = {
  open: 'Conectado',
  connecting: 'Aguardando leitura do QR Code',
  close: 'Desconectado',
  indisponivel: 'Servidor do WhatsApp fora do ar',
};

/** Só aceita imagem embutida vinda da Evolution. */
const toImage = (value: string | null) => (value?.startsWith('data:image/') ? value : null);

/** Liga o número da clínica lendo o QR Code com o celular. */
export function WhatsappSection() {
  const handleError = useErrorHandler();
  const { data, setData, error, reload } = useAdminResource(adminApi.whatsapp);
  const [qr, setQr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const connected = data?.state === 'open';

  // Enquanto o QR Code está na tela, confere se o celular já leu.
  useEffect(() => {
    if (!qr) return;
    const timer = setInterval(() => {
      adminApi.whatsapp().then(setData).catch(() => undefined);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [qr, setData]);

  useEffect(() => {
    if (connected) setQr(null);
  }, [connected]);

  async function generate() {
    setBusy(true);
    setActionError(null);
    try {
      const result = await adminApi.whatsappQr();
      setQr(toImage(result.qrcode));
      if (!result.qrcode) reload();
    } catch (err) {
      setActionError(handleError(err));
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    setActionError(null);
    try {
      setData(await adminApi.whatsappLogout());
      setConfirmLogout(false);
    } catch (err) {
      setActionError(handleError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <SectionHeader title="WhatsApp da clínica" description="Conecte o número que a Bia vai usar para atender os pacientes." />
      {!data ? (
        <LoadState error={error} onRetry={reload} />
      ) : !data.configured ? (
        <div className="rounded-2xl bg-lav-50/70 p-6 ring-1 ring-lav-200">
          <Smartphone className="size-6 text-lav-600" aria-hidden />
          <p className="mt-3 font-bold text-ink">O servidor do WhatsApp ainda não foi ligado</p>
          <p className="mt-1 max-w-xl text-sm text-ink-2">
            Por enquanto, o sistema funciona só com o simulador de paciente. O QR Code aparece aqui depois que a Evolution API estiver configurada.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-surface p-6 ring-1 ring-line">
          <div className="flex flex-wrap items-center gap-3">
            <span className={`${chip} ${connected ? 'bg-good/10 text-good' : 'bg-warn/10 text-warn'}`}>
              {connected && <CheckCircle2 className="size-3.5" aria-hidden />}
              {STATE_LABEL[data.state] ?? data.state}
            </span>
            {!connected && (
              <button type="button" onClick={generate} disabled={busy} className={button.dark}>
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <QrCode className="size-4" aria-hidden />}
                {qr ? 'Gerar outro QR Code' : 'Gerar QR Code'}
              </button>
            )}
            {connected && !confirmLogout && (
              <button
                type="button"
                onClick={() => setConfirmLogout(true)}
                className="ml-auto inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-bad ring-1 ring-bad/25 transition hover:bg-bad/8"
              >
                <Unplug className="size-4" aria-hidden />
                Desconectar número
              </button>
            )}
          </div>
          {connected && confirmLogout && (
            <div role="alertdialog" aria-labelledby="desconectar-titulo" className="mt-4 rounded-2xl bg-bad/5 p-4 ring-1 ring-bad/20">
              <p id="desconectar-titulo" className="font-semibold text-ink">
                Desconectar o WhatsApp da clínica?
              </p>
              <p className="mt-1 text-sm text-ink-2">
                A Bia para de receber e responder mensagens, e os lembretes deixam de sair pelo WhatsApp. As conversas já salvas continuam aqui.
                Para voltar, é só gerar um novo QR Code e ler com o celular (pode ser outro número).
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={disconnect}
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-full bg-bad px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                >
                  {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Unplug className="size-4" aria-hidden />}
                  Sim, desconectar
                </button>
                <button type="button" onClick={() => setConfirmLogout(false)} disabled={busy} className={button.ghost}>
                  Cancelar
                </button>
              </div>
            </div>
          )}
          {actionError && (
            <p role="alert" className={`${alertError} mt-4`}>
              {actionError}
            </p>
          )}
          {qr && (
            <div className="mt-5 flex flex-wrap items-center gap-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="QR Code para conectar o WhatsApp da clínica" className="size-64 rounded-2xl bg-white p-3 ring-1 ring-line" />
              <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-2">
                <li>Abra o WhatsApp no celular da clínica.</li>
                <li>Toque em Aparelhos conectados.</li>
                <li>Toque em Conectar um aparelho e aponte para o código.</li>
              </ol>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
