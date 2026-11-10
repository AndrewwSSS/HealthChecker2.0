// Development-only page at /ui-kit: every kit component in every variant.
// Add new components and variants here in the same commit.
import { useState } from 'react';
import { Alert, Button, PasswordField, Screen, TextField, TextLink, Window, WindowTag } from '..';

function Section({ title, children }) {
  return (
    <section className="grid gap-5">
      <h2 className="border-b border-system/16 pb-2 font-display text-lg font-semibold text-system">{title}</h2>
      {children}
    </section>
  );
}

export default function UiKitPreview() {
  const [name, setName] = useState('');

  return (
    <Screen>
      <main className="mx-auto grid max-w-5xl gap-14 px-4 py-12 sm:px-8">
        <header>
          <h1 className="font-display text-4xl font-bold tracking-display">UI kit</h1>
          <p className="mt-1 text-mist">Every component and variant. Development only.</p>
        </header>

        <Section title="Window">
          <div className="grid gap-8 md:grid-cols-2">
            <Window title="Default window" action={<TextLink to="/ui-kit">View all</TextLink>}>
              <p>Plain window with a title and an action link.</p>
            </Window>
            <Window variant="float" tag="Notification" title="Float window" description="With a tag and a description." centered>
              <p className="text-center text-mist">Used for notifications and dialogs.</p>
            </Window>
            <Window variant="danger" tag="Warning">
              <p className="text-center">Danger window, e.g. a warning about losing a streak.</p>
            </Window>
            <Window tag="Status" tagIcon="none" footer={<>With a footer. <TextLink to="/ui-kit">A link</TextLink></>}>
              <p className="text-center text-mist">Tag without the icon.</p>
            </Window>
          </div>
        </Section>

        <Section title="WindowTag">
          <div className="flex flex-wrap gap-6">
            <WindowTag>Notification</WindowTag>
            <WindowTag icon="none">Status</WindowTag>
            <WindowTag tone="danger">Warning</WindowTag>
          </div>
        </Section>

        <Section title="Button">
          <div className="flex flex-wrap items-center gap-4">
            <Button>Primary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button disabled>Disabled</Button>
            <Button to="/ui-kit" variant="ghost">Link button</Button>
          </div>
        </Section>

        <Section title="TextField and PasswordField">
          <div className="grid max-w-md gap-4">
            <TextField label="Username" value={name} onChange={(e) => setName(e.target.value)} placeholder="Type here" />
            <TextField label="Read only" value="78.2" readOnly />
            <PasswordField label="Password" defaultValue="secret-value" />
          </div>
        </Section>

        <Section title="Alert">
          <Alert className="max-w-md">Invalid username or password.</Alert>
        </Section>

        <Section title="TextLink">
          <p>
            New player? <TextLink to="/ui-kit">Create an account</TextLink>
          </p>
        </Section>
      </main>
    </Screen>
  );
}
