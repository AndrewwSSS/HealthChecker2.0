// Development-only page at /ui-kit: every kit component in every variant.
// Add new components and variants here in the same commit.
import { useState } from 'react';
import { useToast } from '../../contexts/toast';
import {
  ActionMenu, Alert, BodyMap, Button, Checkbox, CheckboxList, Chip, ChoiceList, ConfirmDialog, DataTable, Dialog, Disclosure, Drawing, FieldGroup, FileField, Icon, List, ListRow, PageTitle, Pagination, PasswordField,
  ProgressBar, Screen, SegmentedControl, Select, Spinner, StatTile, StatusRibbon, Tabs, Text, TextArea, TextField, TextLink,
  TopBar, Window, WindowTag,
} from '..';

const PRODUCTS = [
  { value: 1, label: 'Chicken breast', description: '165 kcal / 100 g' },
  { value: 2, label: 'Brown rice', description: '111 kcal / 100 g' },
  { value: 3, label: 'Greek yogurt', description: '59 kcal / 100 g' },
];

const ICONS = [
  'body', 'activity', 'nutrition', 'scale', 'shoe', 'glass', 'flame', 'egg', 'drop', 'wheat', 'sunrise', 'sun', 'moon',
  'apple', 'dumbbell', 'running', 'walking', 'bike', 'swimming', 'yoga',
];

const FOODS = [
  { id: 1, name: 'Chicken breast', calories: 165 },
  { id: 2, name: 'Brown rice', calories: 111 },
  { id: 3, name: 'Greek yogurt', calories: 59 },
];
const FOOD_COLUMNS = [
  { key: 'name', label: 'Name', sortable: true, rowHeader: true, render: (f) => f.name },
  { key: 'calories', label: 'Kcal', sortable: true, descendingFirst: true, numeric: true, className: 'w-28', render: (f) => f.calories },
];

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
  const [bio, setBio] = useState('Runs every morning, tracks protein.');
  const [tab, setTab] = useState('daily');
  const toast = useToast();
  const [page, setPage] = useState(2);
  const [product, setProduct] = useState(2);
  const [ingredients, setIngredients] = useState([1, 3]);
  const [setDone, setSetDone] = useState(true);
  const [photo, setPhoto] = useState(null);
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('-calories');
  const sortKey = sort.replace('-', '');
  const foods = FOODS.toSorted((a, b) => (sort === sortKey ? 1 : -1) * (a[sortKey] > b[sortKey] ? 1 : -1));
  const [goalType, setGoalType] = useState('weight');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <Screen>
      <TopBar
        brand="HealthChecker"
        brandTo="/ui-kit"
        groups={[
          { label: 'UI kit', icon: 'M4 4h16v16H4z', links: [{ to: '/ui-kit', label: 'Components' }, { to: '/', label: 'App' }] },
          { label: 'Goals', icon: 'M4 4v16h16M8 15l4-5 3 3 5-7', links: [{ to: '/goals', label: 'Goals' }] },
        ]}
        actions={<Button variant="ghost" size="sm">Log out</Button>}
      />
      <main className="mx-auto grid max-w-5xl gap-14 px-4 py-12 sm:px-8">
        <header>
          <h1 className="font-display text-4xl font-bold tracking-display">UI kit</h1>
          <p className="mt-1 text-mist">Every component and variant. Development only.</p>
        </header>

        <Section title="List page pieces (Goals)">
          <PageTitle title="Goals" description="Reach a target value before the end date." />
          <div className="flex flex-wrap items-end gap-6">
            <SegmentedControl
              label="Show"
              value={filter}
              onChange={setFilter}
              options={[{ value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'done', label: 'Completed' }]}
            />
            <Select
              label="Goal type"
              value={goalType}
              onChange={(e) => setGoalType(e.target.value)}
              options={[{ value: 'weight', label: 'Weight' }, { value: 'steps', label: 'Steps' }]}
              className="w-48"
            />
          </div>
          <div className="grid gap-7 md:grid-cols-3">
            <Window title="Reach 75 kg">
              <div className="flex flex-wrap gap-2"><Chip tone="system">Weight</Chip><Chip>Until Dec 31</Chip></div>
              <StatTile plain value="78.2" target="75" unit="kg" className="mt-3" />
              <ProgressBar label="Progress" value={0.62} className="mt-2" />
              <div className="mt-4 flex justify-between gap-2">
                <Button size="sm" variant="ghost" onClick={() => setDialogOpen(true)}>Edit</Button>
                <ActionMenu
                  label="More actions for Reach 75 kg"
                  items={[
                    { label: 'Save as template', onSelect: () => toast('Template saved.') },
                    { label: 'Delete', tone: 'danger', onSelect: () => setConfirmOpen(true) },
                  ]}
                />
              </div>
            </Window>
            <Window title="Under 2,200 kcal">
              <StatusRibbon>Achieved</StatusRibbon>
              <div className="flex flex-wrap gap-2"><Chip tone="gold">Calories</Chip></div>
              <StatTile plain value="2,150" unit="/ 2,200 kcal" className="mt-3" />
              <ProgressBar label="Progress" value={1} tone="gold" className="mt-2" />
            </Window>
            <div className="grid content-start gap-3">
              <Alert tone="system">Goal created.</Alert>
              <Alert>Failed to delete.</Alert>
              <Button variant="danger">Danger button</Button>
            </div>
          </div>
          <Dialog
            open={dialogOpen}
            onClose={() => setDialogOpen(false)}
            title="Edit goal"
            actions={<><Button variant="ghost" size="sm" onClick={() => setDialogOpen(false)}>Cancel</Button><Button size="sm" onClick={() => setDialogOpen(false)}>Save</Button></>}
          >
            <div className="grid gap-4">
              <TextField label="Goal name" defaultValue="Reach 75 kg" />
              <Select label="Goal type" options={[{ value: 'weight', label: 'Weight (kg)' }]} />
              <TextField label="Start date" type="date" defaultValue="2026-11-01" />
            </div>
          </Dialog>
          <ConfirmDialog
            open={confirmOpen}
            title="Delete goal"
            message={'Delete "Reach 75 kg"? This cannot be undone.'}
            onConfirm={() => setConfirmOpen(false)}
            onCancel={() => setConfirmOpen(false)}
          />
        </Section>

        <Section title="Dashboard pieces">
          <Window variant="main" tag="Status" tagIcon="none" description="Monday, November 9" centered>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <StatTile value="1,640" unit="kcal" label="Today's calories" to="/ui-kit" />
              <StatTile value={3} label="Meals today" to="/ui-kit" />
              <StatTile value={1} label="Trainings today" to="/ui-kit" />
              <StatTile value={4} label="Active goals" />
              <StatTile size="md" value={69} unit="g" label="Protein (md)" />
            </div>
          </Window>
          <div className="grid gap-7 md:grid-cols-2">
            <Window title="Today's meals" action={<TextLink to="/ui-kit">View all</TextLink>}>
              <List>
                <ListRow title="Breakfast" subtitle="3 items" aside={<Chip tone="system">420 kcal</Chip>} />
                <ListRow title="Lunch" subtitle="4 items" aside={<Chip tone="system">780 kcal</Chip>} />
                <ListRow title="Snack" subtitle="2 items" aside={<Chip tone="system">440 kcal</Chip>} />
                <ListRow
                  title="Rice bowl"
                  subtitle="With rice, chicken"
                  details={<Chip tone="system">146 kcal</Chip>}
                  aside={<ActionMenu label="More actions for Rice bowl" items={[{ label: 'Edit', onSelect: () => {} }]} />}
                />
              </List>
            </Window>
            <Window title="Active goals" action={<TextLink to="/ui-kit">View all</TextLink>}>
              <div className="grid gap-3.5">
                <ProgressBar label="Reach 75 kg" value={0.62} />
                <ProgressBar label="10,000 steps a day" value={0.84} />
                <ProgressBar label="Under 2,200 kcal" value={1} tone="gold" valueText="Achieved" />
                <ProgressBar label="Run 50 km" value={0.63} tone="danger" />
              </div>
            </Window>
          </div>
          <Window title="Recent trainings">
            <List>
              <ListRow title="Leg day" subtitle="Nov 7" aside={<Text as="span" tone="muted" size="sm">62 min</Text>} />
              <ListRow title="Morning run" subtitle="Nov 6" aside={<Text as="span" tone="muted" size="sm">35 min</Text>} />
            </List>
          </Window>
          <Window title="Foods per 100 g">
            <DataTable label="Foods" columns={FOOD_COLUMNS} rows={foods} sort={sort} onSort={setSort} />
          </Window>
          <Window title="Today's metrics">
            <div className="grid gap-5 md:grid-cols-3">
              <FieldGroup legend="Body" className="grid gap-3">
                <TextField label="Weight (kg)" type="number" defaultValue="78.2" />
              </FieldGroup>
              <FieldGroup legend="Activity" icon="activity" className="grid gap-3">
                <TextField label="Steps" type="number" defaultValue="8420" />
              </FieldGroup>
              <FieldGroup legend="Nutrition" className="grid gap-3">
                <TextField label="Water (ml)" type="number" defaultValue="1800" />
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="ghost">-250</Button>
                  <Button size="sm" variant="ghost">+250</Button>
                </div>
              </FieldGroup>
            </div>
          </Window>
          <div className="flex flex-wrap gap-2">
            <Chip>Default chip</Chip>
            <Chip tone="system">System</Chip>
            <Chip tone="gold">Gold</Chip>
            <Chip tone="danger">Danger</Chip>
          </div>
        </Section>

        <Section title="Window">
          <div className="grid gap-8 md:grid-cols-2">
            <Window title="Default window" action={<TextLink to="/ui-kit">View all</TextLink>}>
              <p>Quiet window with a title and an action link.</p>
            </Window>
            <Window variant="main" title="Main window">
              <p>The one most important window of a page.</p>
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
            <Button size="sm">Small</Button>
            <Button size="sm" variant="ghost">Small ghost</Button>
          </div>
        </Section>

        <Section title="ToastStack (useToast)">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={() => toast('Template saved.')}>Show success</Button>
            <Button size="sm" variant="ghost" onClick={() => toast('Could not delete the meal. Please try again.', 'danger')}>
              Show error
            </Button>
            <Button size="sm" variant="ghost" onClick={() => toast('Saving…', 'system', 'preview')}>Show progress</Button>
          </div>
        </Section>

        <Section title="Pagination">
          <Pagination page={page} pageCount={5} onChange={setPage} label="Preview pages" />
        </Section>

        <Section title="Tabs">
          <Tabs
            label="Meals view"
            tabs={[{ value: 'daily', label: 'Daily meals' }, { value: 'saved', label: 'Saved templates' }]}
            value={tab}
            onChange={setTab}
          >
            <Text tone="muted">{tab === 'daily' ? 'Panel: meals of the chosen day.' : 'Panel: saved meal templates.'}</Text>
          </Tabs>
        </Section>

        <Section title="Number fields">
          <div className="flex flex-wrap gap-4">
            <TextField label="Steps" type="number" min={0} defaultValue="8420" className="w-28" />
            <TextField label="Reps" type="number" stepper min={0} step={1} defaultValue="12" className="w-28" />
            <TextField label="Disabled" type="number" stepper disabled defaultValue="12" className="w-28" />
          </div>
        </Section>

        <Section title="Disclosure">
          <Disclosure label="More measurements (2)" className="max-w-md">
            <div className="grid gap-3">
              <TextField label="Waist (cm)" type="number" />
              <TextField label="Hips (cm)" type="number" />
            </div>
          </Disclosure>
        </Section>

        <Section title="ChoiceList">
          <div className="grid max-w-md gap-6">
            <ChoiceList label="Search results" options={PRODUCTS} value={product} onChange={setProduct} />
            <ChoiceList label="Empty" options={[]} value={null} onChange={() => {}} empty="No products found." />
          </div>
        </Section>

        <Section title="Checkbox">
          <div className="grid gap-3">
            <Checkbox label="60 kg × 10" checked={setDone} onChange={(e) => setSetDone(e.target.checked)} />
            <Checkbox label="Public" description="Other users can see and load this template." defaultChecked={false} />
            <Checkbox label="Disabled" disabled />
          </div>
        </Section>

        <Section title="CheckboxList">
          <CheckboxList
            label="Ingredients"
            options={PRODUCTS}
            values={ingredients}
            onChange={setIngredients}
            className="max-w-md"
          />
        </Section>

        <Section title="Drawing">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Drawing name="scale" text="72.4" className="h-26" />
            <Drawing name="gauge" text="18%" share={0.18} className="h-26" />
            <Drawing name="shoe" className="h-26" />
            <Drawing name="glass" share={0.6} className="h-26" />
            <Drawing name="scale" text="-" className="h-26" />
            <Drawing name="gauge" text="-" className="h-26" />
            <Drawing name="glass" className="h-26" />
            <Drawing name="glass" share={1} className="h-26" />
          </div>
        </Section>

        <Section title="Icon">
          <div className="flex flex-wrap gap-4 text-system">
            {ICONS.map((icon) => <Icon key={icon} name={icon} />)}
          </div>
          <div className="flex flex-wrap gap-2">
            {ICONS.map((icon) => <Icon key={icon} name={icon} framed />)}
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <Window title="Breakfast" icon="sunrise" action={<Chip tone="system">420 kcal</Chip>}>
              <List label="Trainings with icons">
                <ListRow icon="dumbbell" title="Strength" subtitle="Nov 7" />
                <ListRow icon="bike" title="Cycling" subtitle="Nov 6" />
              </List>
            </Window>
            <div className="grid content-start gap-5">
              <StatTile icon="flame" value="1,480" unit="kcal" label="Calories" />
              <StatTile icon="egg" size="md" plain value="96" unit="g" label="Protein" />
              <ProgressBar icon="shoe" label="10,000 steps" value={0.82} />
            </div>
          </div>
        </Section>

        <Section title="BodyMap">
          <Window>
            <BodyMap
              items={['neck', 'chest', 'waist', 'biceps', 'hips', 'thigh', 'calf'].map((place) => ({
                place,
                field: <TextField label={`${place[0].toUpperCase()}${place.slice(1)} (cm)`} type="number" placeholder="81" hint="Dec 28" />,
              }))}
            />
          </Window>
        </Section>

        <Section title="FileField">
          <FileField
            label="Choose photo"
            accept="image/*"
            file={photo}
            onChange={(e) => setPhoto(e.target.files[0] || null)}
          />
        </Section>

        <Section title="TextArea">
          <TextArea label="Bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={500} className="max-w-md" />
        </Section>

        <Section title="TextField and PasswordField">
          <div className="grid max-w-md gap-4">
            <TextField label="Username" value={name} onChange={(e) => setName(e.target.value)} placeholder="Type here" />
            <TextField label="Read only" value="78.2" readOnly />
            <PasswordField label="Password" defaultValue="secret-value" />
            <TextField label="Goal name" defaultValue="" error="Enter a name for the goal." />
            <Select label="Goal type" options={[{ value: '', label: 'Pick a type' }]} error="Pick a goal type." />
            <TextArea label="Notes" rows={2} defaultValue="" error="Write at least one word." />
          </div>
        </Section>

        <Section title="Alert">
          <Alert className="max-w-md">Invalid username or password.</Alert>
        </Section>

        <Section title="Text">
          <div className="grid gap-1">
            <Text>Default text.</Text>
            <Text tone="muted">Muted text, e.g. &quot;No meals logged today.&quot;</Text>
            <Text tone="system" size="sm">System, small: Saving…</Text>
            <Text tone="gold" size="sm">Gold, small: Saved</Text>
            <Text tone="danger" size="sm">Danger, small: Save failed</Text>
          </div>
        </Section>

        <Section title="Spinner">
          <Spinner />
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
