import usePageMeta from '../hooks/usePageMeta'
import { metaFor } from '../data/pageMeta'
import WorkshopDeckPage from './WorkshopDeckPage'
import { NONPROFITS, fillNonprofit } from '../data/aiForNonprofits'

export default function AiForNonprofitsPage() {
  usePageMeta(metaFor(NONPROFITS.path))

  return <WorkshopDeckPage workshop={NONPROFITS} fill={fillNonprofit} />
}
