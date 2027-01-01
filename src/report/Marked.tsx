import { markQuotes } from '@/lib/mark'

/** Customer text with the words a finding relies on highlighted. */
export function Marked({ text, quotes }: { text: string; quotes: string[] }) {
  return (
    <>
      {markQuotes(text, quotes).map((part, i) =>
        part.marked ? <mark key={i} className="bg-mark-soft box-decoration-clone text-inherit">{part.text}</mark> : part.text,
      )}
    </>
  )
}
