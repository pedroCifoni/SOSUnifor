import { useEffect, useState, type ReactNode } from 'react'
import { BellRing, ChevronDown, FileText, MapPin, Navigation, ShieldAlert, Wrench, X, type LucideIcon } from 'lucide-react'
import { Timeline } from '@/components/ocorrencias/Timeline'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { ImagemAmpliavel } from '@/components/ui/ImagemAmpliavel'
import { TIPO_LABEL, type GrupoDestino, type Ocorrencia, type TipoOcorrencia } from '@/models/ocorrencia'
import { dataHora } from '@/utils/format'
import { http } from '@/api/client'

const ICONES: Record<TipoOcorrencia, LucideIcon> = {
  manutencao: Wrench,
  denuncia: ShieldAlert,
  sos: BellRing,
}

interface OcorrenciaModalProps {
  ocorrencia: Ocorrencia
  onClose: () => void
  acao?: { label: string; onClick: (destinoId?: string) => void }
  /** Grupos de quem pode receber a ocorrência; ausente = sem seleção de destino. */
  destinos?: GrupoDestino[]
}

function Campo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm text-brand-900">{children}</dd>
    </div>
  )
}

function enderecoDoMapa(latitude: number, longitude: number) {
  const margem = 0.0015
  return `https://www.openstreetmap.org/export/embed.html?bbox=${longitude - margem}%2C${latitude - margem}%2C${longitude + margem}%2C${latitude + margem}&layer=mapnik&marker=${latitude}%2C${longitude}`
}

function enderecoDaRota(latitude: number, longitude: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`
}

function AnexoProtegido({ anexo }: { anexo: NonNullable<Ocorrencia['anexos']>[number] }) {
  const [urlTemporaria, setUrlTemporaria] = useState<string | null>(null)

  useEffect(() => {
    let ativa = true
    let urlCriada: string | null = null
    if (!anexo.url) return
    void http.baixarArquivo(anexo.url).then((arquivo) => {
      urlCriada = URL.createObjectURL(arquivo)
      if (ativa) setUrlTemporaria(urlCriada)
      else URL.revokeObjectURL(urlCriada)
    }).catch(() => ativa && setUrlTemporaria(null))
    return () => {
      ativa = false
      if (urlCriada) URL.revokeObjectURL(urlCriada)
    }
  }, [anexo.url])

  if (anexo.tipo?.startsWith('image/') && urlTemporaria) {
    return <ImagemAmpliavel src={urlTemporaria} alt={anexo.nome} className="h-48" />
  }
  return <div className="grid h-48 place-items-center gap-1 px-3 text-center text-xs text-muted"><FileText size={24} className="mx-auto" />{anexo.nome}</div>
}

export function OcorrenciaModal({ ocorrencia: o, onClose, acao, destinos }: OcorrenciaModalProps) {
  const [destinoId, setDestinoId] = useState<string>('')
  const gruposComPessoas = destinos?.filter((g) => g.pessoas.length > 0) ?? []
  const destino = destinoId || gruposComPessoas[0]?.pessoas[0]?.id
  const sos = o.tipo === 'sos'
  const Icone = ICONES[o.tipo]

  useEffect(() => {
    const aoTecla = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', aoTecla)
    return () => document.removeEventListener('keydown', aoTecla)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-40 grid place-items-end bg-black/50 p-0 sm:place-items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Detalhes da ocorrência ${o.protocolo}`}
        onClick={(e) => e.stopPropagation()}
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-xl sm:rounded-3xl ${
          sos ? 'sm:max-w-2xl' : 'sm:max-w-lg'
        }`}
      >
        <header className={`flex items-start gap-3 p-5 ${sos ? 'bg-sos-500 text-white' : 'border-b border-line'}`}>
          <span
            className={`grid shrink-0 place-items-center rounded-xl ${
              sos ? 'size-12 bg-white text-sos-500' : 'size-10 bg-brand-50 text-brand-500'
            }`}
          >
            <Icone size={sos ? 24 : 20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className={`text-xs ${sos ? 'text-white/90' : 'text-muted'}`}>
              {TIPO_LABEL[o.tipo]} · {o.protocolo}
            </p>
            <h2 className={`font-bold leading-tight ${sos ? 'text-xl' : 'text-base text-brand-900'}`}>{o.titulo}</h2>
          </div>
          <button
            aria-label="Fechar"
            onClick={onClose}
            className={`rounded-lg p-1.5 ${sos ? 'hover:bg-white/20' : 'text-muted hover:bg-brand-50'}`}
          >
            <X size={20} />
          </button>
        </header>

        <div className="space-y-5 p-5">
          <dl className={`grid gap-4 ${sos ? 'sm:grid-cols-2' : 'grid-cols-2'}`}>
            <Campo label="Status">
              <StatusBadge status={o.status} />
            </Campo>
            <Campo label="Registrado em">{dataHora(o.criadoEm)}</Campo>
            <Campo label="Solicitante">{o.solicitante}</Campo>
            <Campo label="Local">
              <span className="inline-flex items-start gap-1">
                <MapPin size={14} className="mt-0.5 shrink-0 text-brand-500" />
                {o.local}
              </span>
            </Campo>
          </dl>

          {o.descricao && (
            <section>
              <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Descrição</h3>
              <p className="whitespace-pre-wrap text-sm text-ink">{o.descricao}</p>
            </section>
          )}

          {o.latitude != null && o.longitude != null && (
            <section className="overflow-hidden rounded-xl border border-line bg-brand-50/40">
              <div className="flex items-center justify-between gap-3 px-3 pt-3">
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-brand-900">Localização GPS registrada</h3>
                  <p className="mt-0.5 text-xs text-muted">{o.latitude.toFixed(6)}, {o.longitude.toFixed(6)}{o.precisaoMetros !== undefined ? ` · precisão aproximada de ${Math.round(o.precisaoMetros)} m` : ''}</p>
                </div>
                <a href={enderecoDaRota(o.latitude, o.longitude)} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-brand-900 px-2.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"><Navigation size={14} /> Rota</a>
              </div>
              <iframe title={`Mapa da ocorrência ${o.protocolo}`} src={enderecoDoMapa(o.latitude, o.longitude)} className="m-3 h-52 w-[calc(100%-1.5rem)] rounded-lg border-0" loading="lazy" />
              <p className="px-3 pb-3 text-[11px] text-muted">Esta é a posição enviada quando o chamado foi registrado.</p>
            </section>
          )}

          {o.anexos && o.anexos.length > 0 && (
            <section>
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">
                Anexos ({o.anexos.length})
              </h3>
              <ul className="grid grid-cols-2 gap-3">
                {o.anexos.map((a, i) => (
                  <li key={`${a.nome}-${i}`} className="overflow-hidden rounded-xl border border-line">
                    {a.url ? <AnexoProtegido anexo={a} /> : <div className="grid h-48 place-items-center px-3 text-center text-xs text-muted">{a.nome} (pré-visualização indisponível)</div>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted">Andamento</h3>
            <Timeline ocorrencia={o} />
          </section>

          {acao && destinos && gruposComPessoas.length > 0 && (
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-brand-900">Encaminhar para</span>
              <div className="relative">
                <select
                  value={destino ?? ''}
                  onChange={(e) => setDestinoId(e.target.value)}
                  className="h-11 w-full appearance-none rounded-xl border border-line bg-white px-3 pr-10 text-sm text-brand-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                >
                  {gruposComPessoas.map((grupo) => (
                    <optgroup key={grupo.rotulo} label={grupo.rotulo}>
                      {grupo.pessoas.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <ChevronDown size={18} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
              </div>
            </label>
          )}

          {acao && destinos && gruposComPessoas.length === 0 && (
            <p role="alert" className="rounded-xl bg-sos-50 px-3 py-2 text-xs text-sos-700">
              Ninguém disponível para receber: não há {destinos.map((g) => g.rotulo.toLowerCase()).join(' nem ')} com conta
              ativa. Atribua o perfil em Usuários.
            </p>
          )}

          {acao && (
            <button
              onClick={() => acao.onClick(destino)}
              disabled={!!destinos && !destino}
              className={`h-12 w-full rounded-xl text-sm font-semibold text-white disabled:opacity-50 ${
                sos ? 'bg-sos-500 hover:bg-sos-700' : 'bg-brand-900 hover:bg-brand-700'
              }`}
            >
              {acao.label}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
