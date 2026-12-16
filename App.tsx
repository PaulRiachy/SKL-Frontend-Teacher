/**
 * SKL Teacher app root (C08): providers, session and navigation come from @skl/shared (ARCHITECTURE §4–5).
 *
 * @format
 */
import { AppRoot } from '@skl/shared/index';
import { APP_ROLE, APP_VERSION } from './src/config';
import { TeacherDrawer } from './src/navigation/TeacherDrawer';

function App() {
  return <AppRoot role={APP_ROLE} drawer={TeacherDrawer} appVersion={APP_VERSION} />;
}

export default App;
