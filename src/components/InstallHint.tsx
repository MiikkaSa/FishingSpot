import { useLiveQuery } from 'dexie-react-hooks';
import { db, setSetting } from '../lib/db';
import { isIos, isStandalone } from '../hooks/useStandalone';

/** TV-50: ohje kotivalikkoon lisäämisestä, kun sovellus avataan iPhonen Safarissa. */
export function InstallHint() {
  const dismissed = useLiveQuery(async () => (await db.settings.get('installHintDismissed'))?.value === true);

  if (dismissed !== false || !isIos() || isStandalone()) return null;

  return (
    <div className="card banner" role="note">
      <p>
        Lisää FishingSpot kotivalikkoon, niin paikkamerkintäsi säilyvät: napauta <strong>Jaa</strong> ja valitse{' '}
        <strong>Lisää Koti-valikkoon</strong>.
      </p>
      <button type="button" className="btn" onClick={() => void setSetting('installHintDismissed', true)}>
        Selvä
      </button>
    </div>
  );
}
