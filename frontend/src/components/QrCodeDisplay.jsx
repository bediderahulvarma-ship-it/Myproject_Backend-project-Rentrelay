import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, QrCode } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { formatDateTime } from '../utils/formatters';

export default function QrCodeDisplay({ qrData, title = 'Single-Use Handover QR Pass' }) {
  const [dataUrl, setDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const payload = qrData?.qrPayload || '';
  const qrStatus = qrData?.qrStatus || 'none';

  useEffect(() => {
    let active = true;
    if (!payload) {
      setDataUrl('');
      return;
    }

    QRCode.toDataURL(payload, {
      width: 220,
      margin: 2,
      color: {
        dark: '#0B0C0F',
        light: '#F2F3F5',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [payload]);

  const handleCopy = async () => {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures on non-HTTPS origins
    }
  };

  return (
    <div className="qr-display-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <QrCode size={17} color="var(--accent)" />
          <strong style={{ fontSize: '0.95rem' }}>{title}</strong>
        </div>
        <StatusBadge status={qrStatus} />
      </div>

      {dataUrl && qrStatus === 'active' ? (
        <div className="qr-image-frame">
          <img
            src={dataUrl}
            alt="RentRelay single-use handover QR code"
            width={200}
            height={200}
            style={{ display: 'block', borderRadius: 8 }}
          />
        </div>
      ) : (
        <div className="qr-inactive-box">
          <QrCode size={28} color="var(--text-muted)" />
          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 8 }}>
            {qrStatus === 'consumed'
              ? 'This QR pass was already scanned and permanently consumed.'
              : qrStatus === 'revoked'
                ? 'This QR pass has been revoked.'
                : qrStatus === 'expired'
                  ? 'This QR pass has expired.'
                  : 'QR pass is issued automatically once the booking is approved.'}
          </p>
        </div>
      )}

      <div style={{ display: 'grid', gap: 6, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
        {qrData?.issuedAt && (
          <div>
            Issued: <span className="font-mono">{formatDateTime(qrData.issuedAt)}</span>
          </div>
        )}
        {qrData?.expiresAt && (
          <div>
            Expires: <span className="font-mono">{formatDateTime(qrData.expiresAt)}</span>
          </div>
        )}
        {qrData?.consumedAt && (
          <div style={{ color: 'var(--status-amber)' }}>
            Scanned at: <span className="font-mono">{formatDateTime(qrData.consumedAt)}</span>
            {qrData?.consumedBy?.name ? ` by ${qrData.consumedBy.name}` : ''}
          </div>
        )}
      </div>

      {payload && qrStatus === 'active' && (
        <div style={{ display: 'grid', gap: 8 }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleCopy}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? 'QR Payload Copied' : 'Copy QR Payload for Manual Fallback'}</span>
          </button>
          <details style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
            <summary style={{ cursor: 'pointer' }}>Show manual QR payload</summary>
            <code
              className="font-mono"
              style={{
                display: 'block',
                marginTop: 6,
                padding: 8,
                background: 'var(--surface-1)',
                borderRadius: 6,
                border: '1px solid var(--border-subtle)',
                wordBreak: 'break-all',
                color: 'var(--text-secondary)',
              }}
            >
              {payload}
            </code>
          </details>
        </div>
      )}
    </div>
  );
}
