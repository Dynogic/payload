# Fork Changes

## Upstream sync log

- **2026-06-04 — synced to upstream `v3.85.0`** (from `v3.76.1`, 378 upstream commits). Merged the `v3.85.0` tag into `app-v3.85.0`. 56 conflicts resolved: 45 i18n files (kept the fork's deliberate string overrides — media wording #31, `Published · Edited` #47, progress-`%` #14, folder-assign keys #20, `saveAndAdd` #45 — while taking upstream's new keys and re-translations), 11 code files hand-merged against their fork-change entries. **Change #2 (Folder View create-button swap) was dropped — upstream independently fixed the same mislabel bug, so the fork's version is obsolete.** Build green (45/45, incl. type-check). New fork releases on this line are versioned `v3.85.0.x`.

- **2026-10-02 — synced to upstream `v3.90.2`** (from `v3.85.0`, 194 upstream commits; entry **#112**). Merged the `v3.90.2` tag into a new branch `app-v3.90.2`, cut from `fork-batch-2026-09-19` at #110 (`319f4906b7`, = `v3.85.0.54`). #111 is NOT in this line (it lands later by cherry-pick). Upstream moved to **pnpm 11.9.0** and **next 16.3.3** (peer `>=16.3.3`); 3.90.0 is a security release that adds `resetPasswordRequestedAt` to auth collections, 3.89 changes the jobs access defaults, 3.87 drops the root `endpoint` property, and lexical goes to 0.50.0. New fork releases on this line are versioned `v3.90.2.x` and their tarballs are named `*-3.90.2.tgz`. Nine conflicts and one type break, every fork behaviour kept:
  - `next/.../Document/renderDocumentSlots.tsx` (#91): upstream threads `user` through the slot server props; the fork's destructure drops the unused `hasSavePermission` (#91 renders every custom save/publish slot regardless). Kept both: `{ id, collectionConfig, globalConfig, locale, permissions, req, user }`.
  - `richtext-lexical/.../upload/client/index.tsx` (#12): upstream replaced `ExclusiveUploadFeatureProps` on the client with a server-resolved `enabledCollectionSlugs`. The client props are now `{ collections, enabledCollectionSlugs, filterOptions? }`; the server still precomputes `filterOptions` per upload collection and the plugin still threads it into the list drawer.
  - `translations/.../my.ts` (#20, #31, #45, #47): upstream replaced the Malay strings in the Burmese file with real Burmese. Took upstream's re-translations, kept the fork's keys (`assign*`, `confirmAssignment`, `folder`, `itemsAssignedToFolder`, `itemsRemovedFromFolder`, `saveAndAdd`), the media wording (`addFile(s)`, `fileToUpload`, `filesToUpload`, `noFile`) and `version:changed` = Published · Edited.
  - `ui/.../BulkUpload/FormsManager/createFormData.ts` + `FormsManager/index.tsx` (#15): upstream added a positional `allowRestrictedFileTypes` (skip the client upload handler when the file needs server validation); the fork's `onProgress` moved to the 6th position after it, and the one caller passes both.
  - `ui/.../FolderView/Drawers/MoveToFolder/index.tsx` (#20): a catch-variable rename on both sides; took upstream's.
  - `ui/src/fields/Tabs/index.tsx` (#22, #59, #70, #76, #78, #81, #86, #102, #110): upstream fixed its preference-based tab restore racing a click (`hasUserSelectedTab`, `resolveRestoredTabIndex`). The fork's #78 had already removed preference restore (`?tab=` is the only source), so the fork's file is kept byte-for-byte; upstream's standalone `resolveRestoredTabIndex.ts` (+ spec) stays in the tree, unused.
  - `ui/.../fieldSchemasToFormState/addFieldStatePromise.ts` (#1, #75, #98, #100): upstream moved tab conditions into the generic `passesCondition` (iterateFields), wrote the tab's state entry before an early return, and added `addedByServer` for tabs. The fork's old tab block is dropped; #1 is re-ported onto upstream's new block (the key is `${parentPath}.${field.id}`, for both the write and the `previousFormState` lookup), which is the key #60's Tabs renderer reads. **#75 needed re-porting**: upstream's new short-circuit returns early for condition-hidden fields and now submits their WHOLE value at the field's own path, so the `disableFormDataSubtree` stamp is now also written in that branch (same guard: data-affecting, not admin-hidden/disabled, option configured). Without it an out-of-band-written field hidden by a condition would be clobbered on save.
  - **Lexical 0.50 (no conflict, a type break).** `PASTE_COMMAND` is now `LexicalCommand<ClipboardEvent | InputEvent | KeyboardEvent>`, so #16's MarkdownPaste handler takes `PasteCommandType` and reads `clipboardData` only when the event has it (`'clipboardData' in event`); any other paste event falls through to the default handling, as it did before.
  - `pnpm-lock.yaml`: taken from upstream and regenerated with pnpm 11.9.0 (the fork's only dependency delta is `focus-trap` 7.5.4 in `@payloadcms/ui`, #55).
  - **Sweep for silent losses.** Every line the fork adds over `v3.85.0` (265 files) was checked against the merged tree: none missing apart from the three conflict lines resolved on purpose above. The one fork-deleted file (`DocumentStaleData/index.scss`, #82) stays deleted.

## Bug Fixes

### 1. Tab ID State Key Fix

**File:** `packages/ui/src/forms/fieldSchemasToFormState/addFieldStatePromise.ts`

Fixed tab condition state tracking for nested tabs. Previously used just `field.id`, now uses `parentPath.field.id` for array items. This fixes tabs inside arrays not properly tracking their condition state.

**Re-ported in #112 (v3.90.2).** Upstream rewrote the tab branch (the tab's condition now rides the generic `passesCondition`, and the state entry gains `addedByServer`). The parent-path key is applied to upstream's new block, for the write and for the `previousFormState` lookup.

### 2. Folder View "Create" Buttons Swapped — DROPPED (absorbed upstream in v3.85.0)

**File:** `packages/ui/src/views/CollectionFolder/index.tsx`

The "Create Document" and "Create Folder" buttons were swapped/mislabeled in the empty folder state. Fixed so correct labels match correct actions.

**Status:** Obsolete as of the v3.85.0 sync — upstream independently fixed the same mislabel (its folder/document buttons are correctly paired and styled). The fork's override was dropped and upstream's version taken wholesale; nothing fork-specific remained in this file.

### 3. Strikethrough Markdown Not Working

**File:** `packages/richtext-lexical/src/packages/@lexical/markdown/MarkdownImport.ts`

Strikethrough (`~~text~~`) wasn't being parsed because single `~` (subscript) was matching first. Fixed by sorting tags by length (longest first) so `~~` matches before `~`.

### 4. Folder Cell Not Updating After Assignment

**File:** `packages/ui/src/elements/FolderView/Cell/index.client.tsx`

Fixed folder column not updating after changing folder assignment. The cell had a ref guard that prevented re-fetching once loaded, even when `folderID` changed. Now tracks `lastLoadedFolderID` and re-fetches when it differs.

### 5. Array Fields with `disableListFilter` Still Show Sub-Fields in Filter Dropdown

**File:** `packages/ui/src/utilities/reduceFieldsToOptions.tsx`

When an array field had `admin.disableListFilter: true`, the function still recursed into its child fields, causing sub-fields (like auto-generated `id`) to appear in the filter dropdown. Fixed by checking `disableListFilter` before recursing into array children.

### 6. Folder Field Label Not Translating in List View

**Files:** `packages/payload/src/folders/buildFolderField.ts`, `packages/translations/src/clientKeys.ts`, `packages/translations/src/languages/*.ts`

The folder field added by `folders: { browseByFolder: true }` had a hardcoded `'Folder'` label instead of using the i18n translation system. Changed to `({ t }) => t('folder:folder')` and added the `folder:folder` translation key to all 43 language files.

### 7. Upload Width/Height Fields Appear in Column Picker and Filters

**File:** `packages/payload/src/uploads/getBaseFields.ts`

The auto-generated `width` and `height` fields on upload collections had `admin.hidden` and `admin.readOnly` but were missing `disableListColumn` and `disableListFilter`. Added both flags so they no longer appear in the column picker or filter dropdown.

### 46. List Status Cell Shows "Changed" After Explicit Unpublish

**File:** `packages/next/src/views/List/enrichDocsWithVersionStatus.ts`

A doc that was published and then explicitly unpublished via the Unpublish action showed **"Changed"** in the list view status cell instead of **"Draft"**. Root cause: `enrichDocsWithVersionStatus` checked the `versions` table for any record with `version._status: 'published'`. That query doesn't distinguish between "doc currently published with pending draft edits" (true "Changed") and "doc was previously published but has since been unpublished" (should be "Draft") — unpublish writes a new draft version record without removing or flagging the old published ones, so both states look identical from the versions table alone.

Fix: query the main collection table (committed state, no `draft: true` flag) for `_status === 'published'` instead of querying the versions table. The main table IS a reliable signal because of how `update.ts` handles writes:

| Scenario                           | `main._status`                                                                  | latest `version._status` |
| ---------------------------------- | ------------------------------------------------------------------------------- | ------------------------ |
| Published + pending autosave draft | `published` (autosave leaves main alone since `isSavingDraft === true`)         | `draft`                  |
| Published → unpublished            | `draft` (unpublish runs with `isSavingDraft === false`, so main is overwritten) | `draft`                  |

Querying the main collection for `_status: 'published'` cleanly separates the two — only the autosave case matches, so only that case renders "Changed". A genuinely unpublished doc correctly renders "Draft".

Zero schema changes, zero write-side changes, no migration — it's a one-query swap on the read path. Version history is preserved exactly as-is; old published version records remain untouched.

### 47. Clearer "Changed" Status Label — `Published · Edited`

**Files:** `packages/translations/src/languages/*.ts` (all 44 language files)

The list view status pill showed **"Changed"** for docs that were published with pending draft edits. That label is ambiguous — _changed how?_ / _changed from what?_ / is it live or not? — and hides the two facts that actually matter to the merchant: (1) customers are still seeing a published version, (2) there are unpublished edits waiting.

Swapped the `version:changed` label from a one-word state ("Changed" / "Modificado" / "Alterado" / "変更済み" / ...) to a compound form that makes both halves explicit: `Published · Edited`. The compound form says exactly what it means: the doc is live AND has been edited since the last publish.

Applied across all 44 language files in `packages/translations/src/languages/`, using each locale's existing translation of `published:` as the first half. Examples:

| Locale | Before       | After                          |
| ------ | ------------ | ------------------------------ |
| `en`   | Changed      | Published · Edited             |
| `es`   | Modificado   | Publicado · Editado            |
| `pt`   | Alterado     | Publicado · Editado            |
| `fr`   | Modifié      | Publié · Modifié               |
| `de`   | Geändert     | Veröffentlicht · Bearbeitet    |
| `it`   | Modificato   | Pubblicato · Modificato        |
| `ja`   | 変更済み     | 公開済み · 編集済み            |
| `zh`   | 已更改       | 已发布 · 已编辑                |
| `ru`   | Изменено     | Опубликовано · Отредактировано |
| `ar`   | تمّ التّغيير | منشور · معدَّل                 |
| ...    | ...          | ...                            |

The pill container is content-sized (`padding: 2px 6px`, no `max-width`) so the longer label fits without layout changes.

### 49. `BulkDelete` Slot on `admin.components.views.list`

**Files:** `packages/payload/src/admin/elements/BulkDelete.ts` (new), `packages/payload/src/admin/types.ts`, `packages/payload/src/collections/config/types.ts`, `packages/payload/src/admin/views/list.ts`, `packages/payload/src/bin/generateImportMap/iterateCollections.ts`, `packages/next/src/views/List/renderListViewSlots.tsx`, `packages/ui/src/views/List/index.tsx`, `packages/ui/src/views/List/ListSelection/index.tsx`, `packages/ui/src/views/List/ListHeader/index.tsx`, `packages/ui/src/views/List/GroupByHeader/index.tsx`

The list-view companion to change #48. Previously the bulk-delete action on the list selection bar was hardcoded to the native `<DeleteMany>` component — projects wanting collection-specific confirmation copy (e.g. "deleting these offers will remove customer access to the bundled products") had no replacement point.

Added a `BulkDelete` slot under the existing `views.list` namespace (sibling of `titleActions` from change #30):

```ts
admin: {
  components: {
    views: {
      list: {
        BulkDelete: '@/components/admin/bulk-delete-with-confirm.client',
      },
    },
  },
}
```

Wired through the same way as the edit-view `DeleteButton` slot (change #48): server resolves the custom component in `renderListViewSlots.tsx`, `ListViewSlots` type carries it, `DefaultListView` destructures it and threads to `<CollectionListHeader>` (in the default list view) and `<ListSelection>` (in the PageControls area for small screens). `CollectionListHeader` threads it to its own `<ListSelection>`, and `GroupByHeader` accepts it for groupBy-enabled collections. `ListSelection` wraps the default `<DeleteMany>` render in `<RenderCustomComponent CustomComponent={CustomBulkDelete} Fallback={<DeleteMany />} />`.

Scope: **collection-only**, not globals (singletons don't have a list view).

No default strings baked in — the slot is a pure abstraction point. The consuming project's custom component owns the dialog copy and confirmation flow. Since Payload's own `<DeleteMany>` already uses the public `ConfirmationModal` from `@payloadcms/ui`, a well-behaved custom component can reuse the same modal primitive and just swap the body text — matches admin chrome automatically.

---

### 48. `DeleteButton` Slot on `admin.components.edit`

**Files:** `packages/payload/src/admin/elements/DeleteButton.ts` (new), `packages/payload/src/admin/types.ts`, `packages/payload/src/collections/config/types.ts`, `packages/next/src/views/Document/renderDocumentSlots.tsx`, `packages/ui/src/elements/DocumentControls/index.tsx`, `packages/ui/src/views/Edit/index.tsx`

Previously, Payload exposed `PublishButton`, `UnpublishButton`, `PreviewButton`, `SaveButton`, and `SaveDraftButton` as replaceable component slots on `admin.components.edit`, but the Delete action was hardcoded to the native `DeleteDocument` component inside `DocumentControls`. Projects that wanted to customize the delete confirmation UI (collection-specific warning copy, custom dialog shell, etc.) had no way to replace it without forking the UI package.

Added a matching `DeleteButton` slot on the collection config:

```ts
admin: {
  components: {
    edit: {
      DeleteButton: '@/components/admin/delete-with-confirm.client',
    },
  },
}
```

Wired through the same way as `UnpublishButton`: server resolves the custom component in `renderDocumentSlots.tsx`, `DocumentSlots` type carries it, `DocumentViewClientProps` picks it up (via `DocumentSlots` extension), `DefaultEditView` destructures it, `DocumentControls` accepts it as `customComponents.DeleteButton` and renders it via `RenderCustomComponent` with the native `<DeleteDocument>` as the fallback.

Scope: **collection-only**, not globals. Globals are singletons and can't be deleted.

No default strings baked in — the slot is a pure abstraction point. The consuming project's custom component owns the dialog copy, the i18n keys, and the confirmation flow entirely. This matches the project-preferred pattern: abstract the UI customization surface in the fork, define strings per-collection in the consuming app.

---

### 51. Array Field — Disable (Not Hide) Add-Row Button in Read-only Mode

**File:** `packages/ui/src/fields/Array/index.tsx`

The `Array` field hid the "+ Add Row" button entirely when `readOnly === true` (`{!hasMaxRows && !readOnly && !hideAddButton && <Button>...}`). That contradicted the `Blocks` field's behavior, which renders the same affordance with `disabled={readOnly || disabled}` so the button stays in place but is inert.

**Bug:** Inconsistent UX between the two fields. Read-only viewers of an Array see the whole Add-Row slot disappear (creating a visible empty gap below the field description), while read-only viewers of a Blocks field see a disabled "+ Add Block" button. Consuming projects ended up shipping sibling `type: 'ui'` placeholders just to fill the gap left by the hidden Array button.

**Fix:** Drop the `!readOnly` term from the JSX guard and pass `disabled={readOnly || disabled}` to the `Button` (mirroring the Blocks pattern). Also early-return from the `onClick` handler when `readOnly || disabled` is truthy — belt-and-braces guard so even if a custom button style somehow remains clickable, no row is appended.

```tsx
// Before
{!hasMaxRows && !readOnly && !hideAddButton && (
  <Button disabled={disabled} onClick={() => { void addRow(value || 0) }}>
    {t('fields:addLabel', ...)}
  </Button>
)}

// After
{!hasMaxRows && !hideAddButton && (
  <Button
    disabled={readOnly || disabled}
    onClick={() => {
      if (readOnly || disabled) return
      void addRow(value || 0)
    }}
  >
    {t('fields:addLabel', ...)}
  </Button>
)}
```

Cross-field consistency with `Blocks` is the goal — both fields now follow the same "disable, don't hide" pattern for the add-row affordance. No new props, no schema change, no migration; consuming projects that previously rendered workaround placeholders alongside arrays can drop them.

---

### 50. `SetStepNav` Stale on Browser Back/Forward Navigation

**File:** `packages/ui/src/elements/StepNav/SetStepNav.tsx`

`SetStepNav` is the side-effect component that pushes a breadcrumb trail into the admin's `StepNavProvider` context. It uses `useEffect` to call `setStepNav(nav)`, with `[setStepNav, nav]` as the dependency array.

**Bug:** On browser back/forward navigation, the trail can render empty (or stuck on the previously visited page's breadcrumbs). Reproduces reliably on custom views: navigate forward via a breadcrumb link, then hit browser back — the destination page's breadcrumbs disappear even though `<SetStepNav nav={[...]}>` is rendered in its tree.

**Cause:** Next.js App Router restores cached RSC payloads on back/forward navigation. When React reconciles the restored tree, it may preserve the `SetStepNav` component instance (same JSX position, same nav reference identity from the server-rendered payload) — so `useEffect` doesn't consider the deps changed and doesn't re-fire. The context state still holds whatever the LAST page wrote (often empty for native list views that don't render `SetStepNav` at all).

**Fix:** Add `usePathname()` from `next/navigation` as an additional `useEffect` dependency. Pathname changes on every navigation, including back/forward, forcing the effect to re-fire and re-register the trail.

```tsx
const pathname = usePathname()

useEffect(() => {
  setStepNav(nav)
}, [setStepNav, nav, pathname])
```

Why `usePathname` is safe to add: `next/navigation` is already a peer dep of `@payloadcms/ui` (used by `providers/SearchParams`, `providers/RouteTransition`, `providers/Params`). The hook returns the current pathname client-side and updates on every soft navigation. No runtime change for forward navigation; only side effect is the effect re-firing on previously-broken back/forward transitions.

Affects every admin view that registers breadcrumbs via `<SetStepNav>` — including all custom views in consuming projects.

---

## Features

### 8. Hash-Based Tab Navigation

**File:** `packages/ui/src/fields/Tabs/index.tsx`

- Tabs now use URL hash (`#tab-name`) instead of preferences storage
- Enables shareable/bookmarkable tab URLs
- Listens to `hashchange` events for browser back/forward navigation
- Handles Next.js navigation (which doesn't trigger hashchange)
- SSR-safe: initializes to first visible tab, then switches to hash-selected tab after hydration
- Removed dependency on `usePreferences` and `useDocumentInfo`

### 9. Dynamic Routes for Multi-Tenant

**Files:** `packages/payload/src/config/createDynamicRoutes.ts`, `packages/payload/src/config/defaults.ts`

- New `createDynamicRoutes()` helper for request-time route resolution
- Fixed `defaults.ts` to preserve getters when merging routes (spread was resolving them prematurely)
- Useful for multi-tenant setups where admin/api routes vary by request context

### 10. Field-Level URL Parameter Defaults

**Files:** `packages/payload/src/fields/config/types.ts`, `packages/payload/src/admin/forms/Form.ts`, `packages/next/src/views/Document/index.tsx`

- New `urlParam` field config option to populate default values from URL query parameters
- Passes search params as `defaultValues` during document creation
- Fixed: when autosave+drafts are enabled, the create route immediately creates a draft and redirects — URL param defaults are now merged into the `payload.create()` data so they survive the redirect

### 11. MIME Type Validation for Uploads

**Files:** `packages/ui/src/elements/Upload/index.tsx`, `packages/ui/src/fields/Upload/index.tsx`, `packages/ui/src/elements/BulkUpload/EditForm/index.tsx`

- New `allowedMimeTypes` prop for Upload component
- New `onInvalidFile` callback for handling invalid file types
- Validates file types client-side before upload begins
- Supports wildcard patterns like `audio/*`, `image/*`
- `data.mimeType` is now available in field `condition` callbacks immediately when a file is dropped. The Upload component dispatches the file's MIME type string into form state on file change, so conditions can check `data.mimeType` without waiting for server upload. The `File` object itself is stripped during serialization (`excludeFiles: true`), so `data.file` is not usable in conditions.

### 12. Upload filterOptions in Lexical Rich Text

**Files:** `packages/richtext-lexical/src/features/upload/server/index.ts`, `packages/richtext-lexical/src/features/upload/client/drawer/index.tsx`, `packages/ui/src/elements/DocumentDrawer/*`

- New `filterOptions` prop for `UploadFeature` in Lexical editor
- Allows filtering upload collections based on context (user, field values, etc.)
- Passes through DocumentDrawer for filtered upload selection

### 13. File Type Icons in Folder View

**Files:** `packages/ui/src/elements/FolderView/FolderFileCard/index.tsx`, `packages/ui/src/elements/FolderView/FolderFileCard/getFileIcon.tsx`, `packages/ui/src/icons/*`

- New icons: `FileIcon`, `ImageIcon`, `VideoIcon`
- Folder view now shows appropriate icon based on file MIME type
- Images show image icon, videos show video icon, others show generic file icon

### 14. Upload Progress in UI

**Files:** `packages/ui/src/forms/Form/index.tsx`, `packages/translations/src/languages/*.ts` (43 files)

- Upload status now shows percentage: `"Uploading ({{progress}}%)"`
- Bulk upload shows: `"Uploading {{current}} of {{total}} ({{progress}}%)"`
- Upload forms always show a progress/loading toast, even during document creation (where `disableSuccessStatus` is true and other form types skip the toast). This ensures users see feedback during client-side uploads which can take time.

### 15. Upload Handler Enhancements

**Files:** `packages/plugin-cloud-storage/src/client/createClientUploadHandler.tsx`, `packages/ui/src/providers/UploadHandlers/index.tsx`, `packages/ui/src/forms/Form/index.tsx`

- Extended upload handlers with `formData` and `onProgress` callback support
- Enables progress tracking for cloud storage uploads
- `createFormData` passes `formData` and `onProgress` to the upload handler, updating the loading toast with real-time upload percentage

### 16. Markdown Paste Support in Lexical

**Files:** `packages/richtext-lexical/src/lexical/plugins/MarkdownPaste/index.tsx`, `packages/richtext-lexical/src/lexical/LexicalEditor.tsx`

- Pasting markdown text auto-formats it (e.g., `**bold**` becomes bold)
- Uses existing markdown transformer infrastructure
- Cmd+Shift+V (or Ctrl+Shift+V) pastes without markdown formatting
- Detects markdown patterns to avoid false positives on regular text

### 17. HighlightFeature and Extended Markdown Transformers

**Files:** `packages/richtext-lexical/src/features/format/highlight/*`, `packages/richtext-lexical/src/features/format/subscript/markdownTransformers.ts`, `packages/richtext-lexical/src/features/format/superscript/markdownTransformers.ts`, `packages/richtext-lexical/src/features/format/underline/markdownTransformers.ts`

- New `HighlightFeature` with `==text==` markdown syntax
- Added markdown transformers to existing features:
  - Subscript: `~text~`
  - Superscript: `^text^`
  - Underline: `++text++`

### 18. Document Header and Breadcrumb Customization

**Files:** `packages/payload/src/collections/config/types.ts`, `packages/ui/src/elements/StepNav/*`, `packages/ui/src/views/Edit/SetDocumentStepNav/index.tsx`, `packages/ui/src/elements/DocumentControls/*`, `packages/next/src/views/Document/index.tsx`

New collection admin options:

- `hideCollectionInBreadcrumb` - Hides collection from breadcrumb, shows `icon / doc title` instead of `icon / collection / doc title`. Useful for singleton-like collections.
- `hideDocumentHeader` - Hides the document header (title and tabs) in edit view
- `showTitleInControls` - Shows document title in the controls bar (useful with `hideDocumentHeader`)

Breadcrumb improvements:

- Current page breadcrumb item is no longer clickable (you're already on that page)
- Increased breadcrumb item max-width from `base(8)` to `base(16)`

Document controls:

- Removed "Last Modified" and "Created" timestamps from controls bar
- Added `flex-shrink: 0` to title to prevent shrinking
- Hide "Creating new [label]" text when `showTitleInControls` is enabled

### 19. List View Relationship Population

**Files:** `packages/payload/src/collections/config/types.ts`, `packages/next/src/views/List/index.tsx`, `packages/next/src/views/List/handleGroupBy.ts`

New collection admin options for controlling relationship population in list views:

- `listDepth` - Controls the depth when fetching documents in list view (default: 0, no population). Set to 1+ to enable relationship population.
- `listPopulate` - Controls which fields are selected when populating relationships. Maps collection slugs to select objects.

```ts
// Example usage
admin: {
  listDepth: 1,
  listPopulate: {
    files: { thumbnailURL: true, url: true, mimeType: true },
  }
}
```

Useful for displaying data from related collections in list views (e.g., showing thumbnails from upload relationships) without fetching entire nested documents.

### 20. Assign Folder from List View Selection

**Files:** `packages/ui/src/views/List/ListSelection/index.tsx`, `packages/payload/src/collections/operations/update.ts`, `packages/translations/src/languages/*.ts`

- New "Assign Folder" button appears when selecting items in list view (when folders are enabled)
- Custom confirmation modal with "Assign" terminology (not "Move")
- Toast messages say "assigned to folder" / "removed from folder"
- Allows folder assignment even on collections with `disableBulkEdit: true` (folder-only PATCH requests are permitted)
- Translations added for all 44 languages

### 22. Tab Change Events

**File:** `packages/ui/src/fields/Tabs/index.tsx`

- Dispatches `payload-tab-change` CustomEvent on tab switch
- Event detail includes `{ label, name, index, parentPath }`
- Enables live preview view mode switching based on admin tab selection

### 23. Custom List Column Headers (`admin.listLabel`)

**Files:** `packages/payload/src/fields/config/types.ts`, `packages/payload/src/utilities/flattenTopLevelFields.ts`

- New `admin.listLabel` option on fields to override the column header label in list view
- By default, nested fields (e.g., inside a group) display "Parent > Child" (e.g., "Pricing > Price")
- Setting `listLabel` replaces that with a custom label
- Supports i18n via `StaticLabel` (string or `Record<string, string>`)

```ts
// Example usage
{
  type: 'group',
  name: 'pricing',
  fields: [
    {
      type: 'number',
      name: 'price',
      admin: {
        listLabel: 'Price', // Shows "Price" instead of "Pricing > Price"
      },
    },
  ],
}
```

### 24. Styled Status Cell Badges

**Files:** `packages/ui/src/elements/Table/DefaultCell/fields/Status/index.tsx`, `packages/ui/src/elements/Table/DefaultCell/fields/Status/index.scss`, `packages/ui/src/elements/Table/DefaultCell/index.tsx`, `packages/ui/src/providers/TableColumns/buildColumnState/renderCell.tsx`

- The `_status` column in list views now renders as styled tinted badge pills instead of plain text
- **Published** → green badge
- **Draft** → yellow/amber badge
- **Changed** → indigo/blue badge (documents with unpublished changes that have a published version)
- List view label changed from `version:draftHasPublishedVersion` ("Draft (has published version)") to `version:changed` ("Changed") to match the document view status
- Works in both light and dark mode via `[data-theme]`
- Uses Payload's `--style-radius-s` CSS variable for consistent border radius

### 25. Human-Readable File Size in List View

**Files:** `packages/ui/src/elements/Table/DefaultCell/fields/FileSize/index.tsx`, `packages/ui/src/elements/Table/DefaultCell/index.tsx`

- The `filesize` column in upload collection list views now displays human-readable sizes (e.g., "2.5 MB") instead of raw byte numbers
- Locale-aware formatting via `Intl.NumberFormat` — decimal and thousand separators adapt to the user's language (e.g., `2,5 MB` in German, `2.5 MB` in English)
- Formatting rules: B (no decimals), KB (1 decimal), MB (1 decimal), GB (2 decimals)

### 26. Em Dash for Empty Cell Values

**File:** `packages/ui/src/elements/Table/DefaultCell/index.tsx`

- Empty cell values now show `—` (em dash) instead of `<No File Name>`, `<No Link Path>`, `<No Data>`, etc.

### 27. Custom Account Menu in Admin Header

**Files:** `packages/ui/src/elements/AppHeader/index.tsx`, `packages/next/src/templates/Default/index.tsx`, `packages/payload/src/config/types.ts`, `packages/payload/src/bin/generateImportMap/iterateConfig.ts`

- New `CustomAccountMenu` prop on `AppHeader` to replace the default account link with a custom component (e.g., a dropdown menu)
- Configured via `admin.components.accountMenu` in the Payload config
- Added `accountMenu` to the admin components type definition and import map generation
- Follows the same pattern as `CustomAvatar` and `CustomIcon`
- Backward compatible — no `accountMenu` in config = existing behavior

### 33. Styled List Header Action Buttons

**Files:** `packages/ui/src/elements/ListHeader/TitleActions/ListCreateNewDocButton.tsx`, `packages/ui/src/elements/ListHeader/TitleActions/ListBulkUploadButton.tsx`, `packages/ui/src/elements/Button/index.tsx`, `packages/ui/src/elements/Button/types.ts`, `packages/ui/src/icons/Upload/index.tsx`

- **"Create New"** button changed from `buttonStyle="pill"` to `buttonStyle="primary"` with `icon="plus"` (left) — makes it the visually prominent primary action across all collection list views
- **"Bulk Upload"** button gains `icon="upload"` (left) — secondary action with visual texture
- New `UploadIcon` added to Payload's icon set (`packages/ui/src/icons/Upload/`) and registered in the Button icon map

### 34. Clickable Table Rows and List View Improvements

**Files:** `packages/ui/src/elements/Table/index.tsx`, `packages/ui/src/elements/Table/index.scss`, `packages/ui/src/utilities/renderTable.tsx`, `packages/ui/src/providers/TableColumns/buildColumnState/index.tsx`, `packages/ui/src/elements/Table/DefaultCell/index.tsx`

- Entire table rows are now clickable in list views, not just the first cell's link
- In list view: clicking a row navigates to the document edit page
- In drawer mode (relationship picker): clicking a row selects the document
- Interactive elements (checkboxes, buttons, links, inputs) are excluded — clicks on these don't trigger row navigation
- Select (`_select`) and drag handle (`_dragHandle`) columns are also excluded
- New `collectionSlug` prop on `Table` component, passed through from `renderTable()`
- Added `cursor: pointer` to table body rows
- Disabled first-cell linked column (`enableLinkedCell` defaults to `false`) — row click handles navigation, so no underlined link on the first column
- Changed `vertical-align: top` to `vertical-align: middle` on `th`/`td` for centered cell content
- Added `height: calc(var(--base) * 2.7)` on `th`/`td` for consistent row height across all collections
- Removed built-in `FileCellComponent` rendering on `filename` fields in upload collections — the filename column now renders as plain text instead of a thumbnail+filename composite

---

### 54. Bulk-Upload "Add Files" Empty State — Iconographic Dropzone

**Files:** `packages/ui/src/elements/BulkUpload/AddFilesView/index.tsx`, `packages/ui/src/elements/BulkUpload/AddFilesView/index.scss`

The bulk-upload drawer's empty state rendered a `subtle` "Select media" button plus a lowercase "or drag and drop media" line, flex-centered inside a full-height dotted dropzone. With nothing to anchor the eye, the content read as a tiny cluster floating in a large void — visually barren and easy to miss that the whole rectangle is a drop target.

Restyled to a proper centered empty-state, matching the single-upload field's tone:

- Added the lucide-react `cloud-upload` glyph (inlined as raw SVG — the fork can't import lucide) as a ~2× muted visual anchor (`--theme-elevation-400`, sized via `calc(var(--base) * 2)`, stroked with `currentColor`). Inlined rather than reusing the shared `UploadIcon` (change #33) — that icon is the bare up-arrow used on the list-header "Bulk Upload" button, where it should stay; the empty-state hero wants the softer cloud glyph to match the project's lucide iconography.
- Promoted the drop gesture to a headline: `upload:dragAndDrop` ("Drag and drop media") now renders as a weighted `--theme-elevation-800` line instead of being buried in the lowercase helper text.
- Kept the `subtle` "Select media" button (`upload:selectFile`) as the secondary affordance below the headline.
- Removed the redundant `general:or` + `upload:dragAndDrop` helper paragraph (the gesture is now the headline) and its `__dragAndDropText` style.

Layout is icon → headline → button, stacked and centered via a new `__content` wrapper; `.dropzone` gains `align-items: center`.

**No new i18n keys** — reuses the existing `upload:dragAndDrop` and `upload:selectFile` strings (both already "media"-worded from change #31), so all 44 locales are covered with zero translation work. No new props, no API surface change — pure presentation.

---

## Configuration/Documentation

### 21. Fork Development Workflow

**Files:** `FORK-DEVELOPMENT.md`, `.gitignore`

- Documentation for building and using the fork locally

### 28. Disable HTML Document Title

**File:** `packages/next/src/utilities/meta.ts`

- Removed `title` from the returned Next.js `Metadata` object
- Payload no longer sets the HTML `<title>` tag on any admin view
- Allows the consuming app to manage `document.title` independently

### 29. Custom Language Resolution (`resolveLanguage`)

**Files:** `packages/payload/src/config/sanitize.ts`, `packages/payload/src/utilities/getRequestLanguage.ts`, `packages/translations/src/types.ts`

- New `resolveLanguage` option on `i18n` config for custom language resolution logic
- Receives `{ acceptLanguageHeader, cookieValue, fallbackLanguage, supportedLanguages }` and returns the language key to use
- Useful for multi-tenant setups where language should be determined by domain, tenant, or custom headers rather than the default cookie/Accept-Language matching
- When not provided, existing exact-match behavior is preserved

```ts
// Example usage
i18n: {
  resolveLanguage: ({ cookieValue, acceptLanguageHeader, supportedLanguages, fallbackLanguage }) => {
    // Custom logic to determine language
    return cookieValue || fallbackLanguage
  },
}
```

### 30. `views.list.titleActions` — Custom Buttons in List Header

**Files:**

- `packages/payload/src/collections/config/types.ts`
- `packages/payload/src/bin/generateImportMap/iterateCollections.ts`
- `packages/payload/src/admin/views/list.ts`
- `packages/next/src/views/List/renderListViewSlots.tsx`
- `packages/ui/src/views/List/index.tsx`
- `packages/ui/src/views/List/ListHeader/index.tsx`

Two separate extension points exist for collection list view actions:

- `admin.components.views.list.actions` — upstream behavior, renders in the **top-right app header** (via `getRouteData.ts` → `DefaultTemplate` → `ActionsProvider` → `AppHeader`)
- `admin.components.views.list.titleActions` — new fork addition, renders in the **list header title area** alongside "Create New" and "Bulk Upload"

Wired `titleActions` through the render pipeline into the collection list header:

- Added `titleActions?: CustomComponent[]` to the `views.list` type in `packages/payload/src/collections/config/types.ts`
- Added `titleActions` to `iterateCollections.ts` so the import map generator registers its components
- Added `TitleActions?: React.ReactNode[]` to `ListViewSlots` type
- `renderListViewSlots` renders `views.list.titleActions` components into `result.TitleActions`
- `DefaultListView` destructures `TitleActions` and passes it to `CollectionListHeader`
- `CollectionListHeader` destructures and spreads custom actions after the built-in buttons

```ts
// Example usage in a collection config
admin: {
  components: {
    views: {
      list: {
        // Renders next to "Create New" / "Bulk Upload" in the list header
        titleActions: ['@/components/admin/my-import-button'],

        // Renders in the top-right app header (upstream behavior, unchanged)
        // actions: ['@/components/admin/my-global-action'],
      },
    },
  },
}
```

### 31. Rename "File/Files" to "Media" in Upload Translations (all 44 languages)

**File:** `packages/translations/src/languages/*.ts`

Updated in English (`en.ts`) and all 43 other language files:

- `upload.addFile`: `'Add file'` → `'Add media'` (native equivalent)
- `upload.addFiles`: `'Add files'` → `'Add media'` (native equivalent)
- `upload.filesToUpload`: `'Files to Upload'` → `'Media to Upload'` (native equivalent)
- `upload.fileToUpload`: `'File to Upload'` → `'Media to Upload'` (native equivalent)
- `upload.dragAndDrop`: `'Drag and drop a file'` → `'Drag and drop media'` (native equivalent)
- `upload.dragAndDropHere`: `'or drag and drop a file here'` → `'or drag and drop media here'` (native equivalent)
- `upload.noFile`: `'No file'` → `'No media'` (native equivalent)
- `upload.selectFile`: `'Select a file'` → `'Select media'` (native equivalent)

### 32. Hide No-Results Message When BeforeListTable CTA Is Present

**File:** `packages/ui/src/views/List/index.tsx`

- The "no results" message is now hidden when a `beforeListTable` component is registered AND the query is unmodified (no active search or filters)
- When filters/search are active (`modified === true`), Payload's no-results message is always shown regardless of `BeforeListTable`
- This allows CTA components in `beforeListTable` to cleanly replace the empty state without CSS hacks
- Uses `modified` from `useListQuery()` to distinguish "truly empty collection" from "filtered to zero results"

### 35. Consistent Capitalization in "Create New" Labels

**Files:** `packages/translations/src/languages/en.ts`, `packages/translations/src/languages/it.ts`, `packages/translations/src/languages/id.ts`, `packages/translations/src/languages/pt.ts`

- `createNewLabel` and `creatingNewLabel` had inconsistent capitalization with `createNew` (e.g., "Create New" button vs "Create new Offer" empty state CTA)
- Fixed in all 4 affected languages: English, Italian, Indonesian, Portuguese

### 36. `headerActions` Custom Component Slot for Blocks and Array Fields

**Files:** `packages/ui/src/fields/Blocks/index.tsx`, `packages/ui/src/fields/Array/index.tsx`, `packages/ui/src/forms/fieldSchemasToFormState/renderField.tsx`

- New `admin.components.headerActions` slot for blocks and array fields
- Renders custom components inside the field header `<ul>` alongside "Collapse All", "Show All", and the clipboard action menu
- Processed via `renderField.tsx` the same way as `beforeInput`/`afterInput`
- Components receive `path` and `schemaPath` via `clientProps`
- Useful for adding field-level action buttons (e.g., bulk import, batch operations) directly in the header bar

```ts
// Example usage
{
  name: 'myBlocks',
  type: 'blocks',
  blocks: [...],
  admin: {
    components: {
      headerActions: ['@/components/admin/my-header-action'],
    },
  },
}
```

### 38. `hideAddButton` for Blocks and Array Fields

**Files:** `packages/payload/src/fields/config/types.ts`, `packages/ui/src/fields/Blocks/index.tsx`, `packages/ui/src/fields/Array/index.tsx`

- New `admin.hideAddButton` boolean option for blocks and array fields
- When `true`, hides the default "Add Block" / "Add Row" button
- Use `admin.components.afterInput` to provide custom add buttons when the default is hidden
- Follows the same pattern as `isSortable` and `initCollapsed`

```ts
{
  name: 'series',
  type: 'blocks',
  blocks: [...],
  admin: {
    hideAddButton: true,
    components: {
      afterInput: ['@/components/admin/custom-add-button'],
    },
  },
}
```

### 37. Custom File Icon for Non-Image Uploads

**Files:** `packages/ui/src/elements/Upload/index.tsx`, `packages/ui/src/elements/Upload/index.scss`

- New `FileIcon` prop on the `Upload` component: `React.ComponentType<{ mimeType: string }>`
- When a non-image file is selected, renders `<FileIcon mimeType={value.type} />` instead of the generic white document SVG
- If no `FileIcon` prop is provided, non-image uploads show just the filename and actions (no placeholder icon)
- Image uploads still show the actual thumbnail preview as before
- File icon renders inline with the filename input row (not in a separate column)
- New `__filename-row` and `__file-icon` CSS classes for layout

### 40. Custom `Pill` Component for Block Row Headers

**Files:** `packages/payload/src/fields/config/types.ts`, `packages/ui/src/fields/Blocks/BlockRow.tsx`, `packages/ui/src/fields/Blocks/index.tsx`, `packages/ui/src/forms/fieldSchemasToFormState/renderField.tsx`, `packages/payload/src/bin/generateImportMap/iterateFields.ts`

- New `admin.components.Pill` slot on `Block` type
- Replaces the default block type label text inside the pill badge in row headers
- The custom component receives standard client props and can read form state to render dynamic labels
- Useful for blocks that need context-aware labels (e.g., "Module" vs "Season" vs "Section" based on a parent field value)

```ts
// Example usage in a block definition
{
  slug: 'seriesSectionBlock',
  admin: {
    components: {
      Pill: '@/components/admin/series-section-pill',
    },
  },
}
```

### 42. `hideAddBelow` for Blocks and Array Fields

**Files:** `packages/payload/src/fields/config/types.ts`, `packages/ui/src/fields/Blocks/index.tsx`, `packages/ui/src/fields/Blocks/BlockRow.tsx`, `packages/ui/src/fields/Blocks/RowActions.tsx`, `packages/ui/src/fields/Array/index.tsx`, `packages/ui/src/fields/Array/ArrayRow.tsx`, `packages/ui/src/elements/ArrayAction/index.tsx`

- New `admin.hideAddBelow` boolean option — hides the "Add Below" action from each row's action menu
- Row action menus with `hideAddBelow: true` show: Move Up, Move Down, Duplicate, Remove (no Add Below)

### 41. `hideClipboard` for Blocks and Array Fields

**Files:** `packages/payload/src/fields/config/types.ts`, `packages/ui/src/fields/Blocks/index.tsx`, `packages/ui/src/fields/Array/index.tsx`, `packages/ui/src/elements/ArrayAction/index.tsx`

- New `admin.hideClipboard` boolean option for blocks and array fields
- When `true`, hides the "Copy Field" / "Paste Field" menu from the header and the "Copy Row" / "Paste Row" buttons from each row's action menu
- Row action menus still show Move Up, Move Down, Add Below, Duplicate, and Remove

### 39. Remove Client-Side "A file is required" Validation from Upload

**File:** `packages/ui/src/elements/Upload/index.tsx`

- Removed the hardcoded `if (!value && value !== undefined) return 'A file is required.'` check from the Upload component's client-side `validate` function
- This validation conflicted with collections using `filesRequiredOnCreate: false` (e.g., collections supporting both file uploads and YouTube source types)
- File-required validation should be handled by collection-level `beforeValidate` hooks, which can apply conditional logic based on source type
- The filename-required check (`'A file name is required.'`) is preserved

### 43. Hide Duplicate Title in DocumentDrawer When `showTitleInControls` Is Enabled

**File:** `packages/ui/src/elements/DocumentControls/index.tsx`

- When a document is opened in a `DocumentDrawer` (inline create/edit from relationship fields), the title was shown twice: once in the drawer header and once in the document controls bar (when `showTitleInControls: true`)
- Now skips the controls bar title render when `isInDrawer` is true, since the drawer header already displays the document title
- Does NOT use `hideDocumentHeader` — that would also hide tabs (Content/Teaser etc.) which are needed in drawers
- Affects all collections using `showTitleInControls: true` when opened via DocumentDrawer

### 44. `allowedMimeTypes` and `drawerContext` on DocumentDrawer

**Files:** `packages/ui/src/elements/DocumentDrawer/types.ts`, `packages/ui/src/elements/DocumentDrawer/Provider.tsx`, `packages/ui/src/elements/DocumentDrawer/DrawerContent.tsx`, `packages/ui/src/elements/Upload/index.tsx`, `packages/ui/src/exports/client/index.ts`

- New `allowedMimeTypes` prop on `DocumentDrawer` — restricts file uploads to specific MIME types when creating documents in a drawer (e.g., `['video/*']` for video-only uploads)
- New `drawerContext` prop (`Record<string, unknown>`) — arbitrary context data accessible to custom field components inside the drawer via `useDocumentDrawerContext().drawerContext`
- Both flow through `DocumentDrawerContent` → `DocumentDrawerContextProvider` → context
- Upload component reads `allowedMimeTypes` from drawer context as fallback when not passed as direct prop
- New `useOptionalDocumentDrawerContext()` hook — safe version that returns `null` when not inside a provider (for components that render both inside and outside drawers)

```ts
// Example: video-only upload drawer
<DocumentDrawer
  collectionSlug="files"
  allowedMimeTypes={['video/*']}
  onSave={handleSave}
/>

// Example: product drawer with custom field filtering
<DocumentDrawer
  collectionSlug="products"
  drawerContext={{ excludeProductTypes: ['course', 'series', 'collection', 'playlist'] }}
  onSave={handleSave}
/>
```

### 45. "Save & Add" Behavior in DocumentDrawer

**Files:** `packages/ui/src/elements/DocumentControls/index.tsx`, `packages/ui/src/elements/DocumentDrawer/DrawerContent.tsx`, `packages/ui/src/elements/DocumentDrawer/Provider.tsx`, `packages/next/src/views/Document/index.tsx`, `packages/translations/src/languages/*.ts`, `packages/translations/src/clientKeys.ts`

When a document is opened in a `DocumentDrawer` (e.g., from a relationship field):

- **Create mode:** Shows "Save & Add" button instead of Publish/SaveDraft — saves the document and auto-closes the drawer. The `onSave` callback fires before close so the parent can add the relationship.
- **Edit mode:** Shows standard "Save" button (no "& Add" since the item is already in the relationship).
- **Autosave:** Disabled in drawers — no background saves while editing inline.
- **No auto-draft in drawers:** Skips the server-side auto-draft creation for `autosave + drafts` collections when inside a drawer. The document is only created when the user explicitly clicks "Save & Add".
- **Draft-enabled collections:** Saved as draft (user can publish later from the collection list).
- **Non-draft collections:** Saved normally.
- **Dot menu:** Hidden in create drawers (no Create New / Duplicate / Delete for a document being created).

This applies universally to all DocumentDrawers, not just specific collections.

Changes:

- `Document/index.tsx`: Skip auto-draft creation when `drawerSlug` is present (`!drawerSlug` added to condition).
- `DocumentControls`: When `isInDrawer`, renders only `SaveButton` (with "Save & Add" label for create, default "Save" for edit). Hides `PublishButton`, `SaveDraftButton`, `Autosave`, and dot menu (in create drawers). Removed "Create New" from the dot menu globally — Duplicate and Delete remain.
- `DrawerContent.onSave`: On create, closes the drawer (`closeModal`) instead of reloading with the new document (`getDocumentView`). Calls `onSaveFromProps` before closing. Uses `isCreateDrawer` (based on original `docID` prop) instead of `operation` to handle draft+autosave collections correctly.
- `Provider.tsx`: Added `isCreateDrawer` to drawer context type and value.
- Added `general:saveAndAdd` translation key to all 44 language files and `clientKeys.ts`.

---

### 46. `payload.validate()` — Dry-Run Field Validation Without Database Writes

**Files:** `packages/payload/src/collections/operations/validate.ts` (new), `packages/payload/src/collections/operations/local/validate.ts` (new), `packages/payload/src/index.ts`

New local-API method `payload.validate({ collection, id, data, operation, user, overrideAccess })` that runs field-level validation for a hypothetical create/update **without touching the database, opening a transaction, or invoking hooks with side effects**. Throws `ValidationError` (already exported from `payload`) on field validation failure; resolves to void on success.

Composes the existing internal `beforeChange` field-validation function (`packages/payload/src/fields/hooks/beforeChange/index.ts`) — the same step the real `update` operation runs prior to writing — but exposed as a standalone public operation that has no write code path.

**Use case:** pre-flight cascade publishes. Before kicking off a multi-doc publish loop, ask each draft "would publishing you pass required-field validation?" without actually attempting (and partially completing) the publish. Avoids the partial-state mess of "5 of 8 published, 3 failed mid-loop and stayed draft" when one of the children has missing required fields.

```ts
import { ValidationError } from 'payload'

try {
  await payload.validate({
    collection: 'products',
    id: productId,
    data: { _status: 'published' },
    overrideAccess: false,
    user,
  })
  // would publish cleanly
} catch (err) {
  if (err instanceof ValidationError) {
    // err.data.errors is [{ path, message, label? }, ...]
  }
}
```

Signature mirrors `payload.update({ id, ... })` minus everything write-related. Defaults: `operation: 'update'`, `overrideAccess: false`.

**Notes / scope:**

- Runs **only field-level** `beforeChange` validation (where required-field checks and per-field validators live). Collection-level `beforeValidate` / `beforeChange` hooks are intentionally skipped — they may have side effects unsafe in a dry run. Document this constraint at the call site if hook-based validation is critical.
- The existing doc is fetched with `overrideAccess: true` so callers can validate even without read perms; access control on the validate call itself is enforced via `overrideAccess` passed through to `beforeChange` (mirroring `update`).
- Pure CPU after the single `findByID` read. No transaction begin/commit/rollback overhead.

---

### 52. Skip `initI18n` Memoization in Development for Hot-Reload

**File:** `packages/translations/src/utilities/init.ts`

`initI18n` is wrapped in `memoize(impl, ['language', 'context'])` so the merged-translations + dateFNS init runs once per `(language, context)` pair and the result is cached forever in module scope. In production this is desirable — translations don't change at runtime.

In development this defeats hot-reload of project-side locale edits: even if the consumer rebuilds `config.translations` from fresh-on-disk JSON, `initI18n` returns the first-ever cached `I18n` (with its captured `t` closure over the stale `mergedTranslations`) and the new strings never reach Payload admin without a full Next.js restart.

Fix: short-circuit `memoize` to return `fn` directly when `process.env.NODE_ENV === 'development'`. Dev hits the impl on every call — fresh merge from `config.translations[language]` each request, so JSON edits flow through with just a browser refresh. Prod behavior unchanged (cache map populated as before).

Required for projects that build `config.translations[language]` lazily (e.g., via a Proxy that re-reads JSON from disk in dev). Without this patch the lazy build is wasted — the memoize layer caches the very first result.

---

### 53. Defer `config.i18n.translations` Editor Merge in Development

**Files:** `packages/translations/src/utilities/mergeForDevHotReload.ts` (new), `packages/translations/src/exports/utilities.ts`, `packages/payload/src/config/sanitize.ts`, `packages/payload/src/fields/config/sanitize.ts`, `packages/payload/src/index.ts`, `packages/payload/src/exports/shared.ts`, `packages/richtext-lexical/src/index.ts`

Sibling of #52. Multiple places in Payload's setup pipeline eagerly merge their own i18n contributions into the project-supplied `config.i18n.translations`:

1. Root sanitize, editor-level — `packages/payload/src/config/sanitize.ts`
2. Per-field sanitize, field-level editor — `packages/payload/src/fields/config/sanitize.ts`
3. Lexical feature i18n — `packages/richtext-lexical/src/index.ts`

Each used `deepMergeSimple(config.i18n.translations, X)` which **walks the project's Proxy-backed translations and writes back a plain-object snapshot**. For a project that supplies a Proxy-backed translations object (so each `[lang]` access re-reads fresh JSON from disk in dev), this defeats change #52 — the next `initI18n` call reads the snapshot and project-side strings freeze until restart.

Fix: introduce `mergeForDevHotReload(original, additional)` in `@payloadcms/translations/utilities`. In dev it returns a Proxy that defers `deepMergeSimple` to per-`[lang]` access, preserving the chain of Proxies all the way back to the project's reactive translations. In prod it falls through to eager `deepMergeSimple` — identical behavior, no overhead. Replace all three call sites above. The chain composes safely: each layer wraps the previous, per-`[lang]` access cascades through every wrapper back to the original Proxy.

Required for the same use case as #52: projects with Proxy-backed translations need all of these patches to fully hot-reload locale JSON without server restart.

---

### 55. Externalize `focus-trap` in the `@payloadcms/ui` Client Bundle

> Cherry-picked from `app-v3.76.1` (where it is #54) via fork change c53c41aea1; renumbered to #55 here to avoid colliding with this branch's #54 (Bulk-Upload empty state).

**Files:** `packages/ui/bundle.js`, `packages/ui/package.json`

The esbuild client bundle (`dist/exports/client`) inlined `@faceless-ui/modal`'s `focus-trap` dependency, giving the admin a **private copy of focus-trap with its own module-level trap stack**. focus-trap's stacking contract — activating a new trap pauses the currently active one — only works within one module instance, so any project-side overlay using its own `focus-trap` import (e.g. a Radix dialog with a companion trap, stacked over a Payload drawer) could never pause the drawer's trap. The drawer's capture-phase `focusin` handler then revokes every focus attempt inside the overlay: clicks work (`allowOutsideClick: true`) but text inputs can't hold focus, making typing impossible.

Fix: add `'focus-trap'` to the client bundle's `external` list so the compiled output emits `import ... from 'focus-trap'` and shares the consuming app's single module instance (one trap stack); add `focus-trap@7.5.4` (the exact version `@faceless-ui/modal@3.0.0` pins) to `dependencies` so resolution doesn't rely on hoisting.

Consumer contract: a project component stacking a focusable overlay over a Payload drawer should activate a passive `focus-trap` (`initialFocus: false`, `returnFocusOnDeactivate: false`) on the overlay's content node for the time it is mounted — the drawer's trap pauses while the overlay is open and resumes on close. See varig `src/components/ui/dialog.tsx`.

_Since #111 (2026-10-02) varig draws every drawer as its own Radix dialog and deleted that bridge; the externalization stays, harmless._

---

### 56. Compound Indexes on Polymorphic Relationship Sub-Paths (`item.relationTo`)

> Cherry-picked from `app-v3.76.1` (where it is #55, commit f109b9a166); renumbered to #56 here to avoid colliding with this branch's #55 (focus-trap externalization).

**File:** `packages/payload/src/collections/config/sanitizeCompoundIndexes.ts`

A collection-config compound index cannot reference the stored sub-paths of a polymorphic relationship — `indexes: [{ fields: ['store', 'item.relationTo', 'slug'], unique: true }]` throws `InvalidConfiguration: Field item.relationTo was not found` at boot, because `sanitizeCompoundIndexes` resolves every path through `getFieldByPath`, and `relationTo` / `value` are properties of the polymorphic value shape, not fields. This makes it impossible to express "unique per related collection" — e.g. a slug registry where products and offers each get their own namespace per store.

Fix: when `getFieldByPath` returns null and the path's final segment is `relationTo` or `value`, resolve the parent path instead; if the parent is a polymorphic relationship/upload field (`relationTo` is an array), accept the path, carrying the parent's localization info (`localizedPath` becomes e.g. `item.<locale>.relationTo`). The sanitized entry keeps the original dotted `path`, which `db-mongodb`'s `buildSchema` already uses verbatim for `schema.index(...)`, and `buildVersionCompoundIndexes` prefixes with `version.` as usual. All other paths still throw exactly as before.

**MongoDB adapter only.** SQL adapters (drizzle) store polymorphic relationships in a separate rels table; such an index config was a boot error before this change and remains unsupported on SQL — it will now reach the drizzle schema builder unvalidated, so don't use it there.

First consumer: varig's `slugs` collection (`{ fields: ['store', 'item.relationTo', 'slug'], unique: true }`), replacing a wrong per-store-global `['store', 'slug']` unique index that rejected a product and an offer sharing a name.

---

### 57. Dispatch `admin:hashchange` After Hash-Tab `replaceState`

**File:** `packages/ui/src/fields/Tabs/index.tsx`

Hash-based tab navigation (change #8) writes the active tab's hash via `window.history.replaceState`, which fires **no native event** — `hashchange` only fires on real navigations. Consuming-app components that derive UI from `window.location.hash` (e.g. varig's sidebar nav highlighting the active settings tab) had no way to observe a tab click; they only stayed in sync by accident, via Next.js's patched `replaceState` changing `useSearchParams()` identity.

Fix: after the `replaceState` in `handleTabChange` (both the set-hash and clear-hash branches), dispatch `window.dispatchEvent(new Event('admin:hashchange'))`. The event name is hardcoded — the fork can't import the consuming app — and is a cross-repo contract: varig's `src/lib/admin/replace-hash.js` exports the same string (`AdminHashChangeEvent`) and its own `replaceHash()` writer dispatches it too, so any subscriber listening for `hashchange` + `popstate` + `admin:hashchange` sees every hash write regardless of who wrote it.

No behavior change for apps that don't listen; one extra no-listener event dispatch per tab click.

---

### 58. `hideTabs` on DocumentDrawer — trim field-level tabs in the in-drawer edit view

**Files:** `packages/ui/src/elements/DocumentDrawer/types.ts`, `packages/ui/src/elements/DocumentDrawer/Provider.tsx`, `packages/ui/src/elements/DocumentDrawer/DrawerContent.tsx`, `packages/ui/src/fields/Tabs/index.tsx`

New `hideTabs?: string[]` prop on `DocumentDrawer` — hides field-level tabs by their `hash` while a document is open in that drawer, without touching the collection schema or the full-screen edit view.

- Flows through the same path as `allowedMimeTypes` / `drawerContext` (change #44): `DocumentDrawerProps` (types.ts) → `DocumentDrawerContent` destructure (DrawerContent.tsx) → `DocumentDrawerContextProvider` → `DocumentDrawerContextProps` (Provider.tsx, available via `useDocumentDrawerContext()`).
- The `Tabs` field reads it with `useOptionalDocumentDrawerContext()?.hideTabs` and folds `hash ∈ hideTabs` into each tab's `passesCondition`. Because every downstream behavior already keys off `passesCondition`, a hidden tab is uniformly excluded: it is not the initial tab, is unreachable by URL hash (falls back to the first visible tab), is not rendered, and the auto-switch effect moves off it if it becomes hidden.
- Outside a drawer there is no context, so `hideTabs` is `undefined` and the full tab set renders unchanged — zero behavior change for the standard edit view.

```tsx
// Reduced quick-create drawer: hide the Page builder + Access tabs
<DocumentDrawer collectionSlug="offers" hideTabs={['page', 'access']} onSave={handleSave} />
```

Enables a reduced create/edit flow in a drawer (e.g. varig's product "Sell" tab opening a sales page with only Details + What's Included + Pricing) while the full builder stays reachable via the full-screen view.

---

### 59. Scope hash-tab navigation to the top-level document (no drawer hash collision)

**File:** `packages/ui/src/fields/Tabs/index.tsx`

Bug fix for a drawer-vs-document collision in the hash-tab feature (changes #8 + #57). A `Tabs` field drives `window.location.hash` globally: `getTabIndexFromHash` reads it, `handleTabChange` writes it via `replaceState` + dispatches `admin:hashchange`. But a `DocumentDrawer` layers its document **over** another document whose `Tabs` field reads the **same** hash. So clicking a tab in a drawer whose `hash` collides with the underlying doc's (e.g. both an offer and a product have `content` / `appearance` tabs) wrote that hash → the underlying doc's `Tabs` field reacted and jumped tabs, desyncing/closing the drawer and wedging focus.

Fix: when the field is inside a drawer (`useOptionalDocumentDrawerContext()` is non-null — already wired for #58's `hideTabs`), it no longer participates in URL-hash navigation. `getTabIndexFromHash` returns `null` (never reads the hash), and `handleTabChange` skips the `replaceState` + `payload-tab-change` + `admin:hashchange` broadcast — tab state stays purely local (`setActiveTabIndex`). Only the top-level document owns the URL hash; deep-linking and the consuming app's hash sync are unchanged outside drawers.

Repro that's now fixed: open a product → Sell tab → New Sales Page (offer drawer) → click a tab that shares a hash with the product (e.g. Appearance) → previously the product jumped tabs behind the drawer and the UI froze; now the drawer tab switches in place.

---

### 60. Tab-level `admin.condition` actually hides the tab header (key by the tabs field's own `path`)

**File:** `packages/ui/src/fields/Tabs/index.tsx`

Bug fix: a tab-level `admin.condition` evaluated correctly server-side but **never hid the tab header** for a top-level `tabs` field, so a falsy condition left an empty, clickable tab in the bar. (The tab's _contents_ were hidden because `passesCondition` propagates to children, but the header stayed.)

Root cause is a key mismatch between the form-state writer and the renderer. The form-state builder (`addFieldStatePromise`) keys each tab's `passesCondition` under **`${tabsFieldPath}.${tab.id}`** — it passes the _tabs field's own_ `path` as the tab's `parentPath` (the tab `id` is auto-assigned during sanitize when a condition is present). But the `Tabs` renderer built its lookup key from **this component's `parentPath`** (the tabs field's _parent_), which for a top-level tabs field is `''` — so it looked up `tab.id` while the state lived under `_index-N.tab.id`. The keys never matched and `passesCondition` fell back to `?? true`, leaving the tab visible.

Fix: in the `tabStates` selector, build `fieldKey` from this component's own `path` (which equals the writer's `${tabsFieldPath}`), not `parentPath`:

```ts
// before:  const fieldKey = parentPath ? `${parentPath}.${id}` : id
const fieldKey = path ? `${path}.${id}` : id
```

The React-Compiler memo dependency for that selector follows the same swap (`parentPath` → `path`). Tabs **without** a condition are unaffected (no state entry exists at either key, so they default visible); only conditional tabs change — they now hide their header when the condition is falsy, in both top-level and nested (group/array) tabs fields. This is what makes `kind`-conditional offer tabs (varig: solo offers omit _What's Included_ + _Page_) work without a custom Tabs component.

---

### 61. `drawerContext.saveMode` — three selectable drawer save behaviors

**Files:** `packages/ui/src/elements/DocumentControls/index.tsx`, `packages/ui/src/elements/DocumentDrawer/DrawerContent.tsx`, `packages/ui/src/elements/SaveDraftButton/index.tsx`

Fork change #45 collapses **every** document drawer to a single "Save & Add" button. That's right for relationship "save and add another" flows, but wrong for a standalone create/edit drawer whose document is publishable in its own right (varig's Sell-tab "Create Offer" / "Edit offer" drawers — an offer must be published to be buyable). This makes the drawer's save behavior selectable via `drawerContext.saveMode` (`drawerContext` plumbing is from #44):

```tsx
const saveMode = drawerContextOpts?.saveMode ?? 'saveAndAdd' // absent → #45 default
const drawerDefault = isInDrawer && saveMode === 'default'
const drawerSaveAndAdd = isInDrawer && saveMode === 'saveAndAdd'
const createEditCreate = isInDrawer && saveMode === 'createEdit' && isCreateDrawer
const createEditEdit = isInDrawer && saveMode === 'createEdit' && !isCreateDrawer
```

| `saveMode`                       | Buttons                                                                              | Autosave                                  | On create-save                        |
| -------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------- | ------------------------------------- |
| `'saveAndAdd'` _(absent → this)_ | lone "Save & Add" (create) / "Save" (edit) — **#45**                                 | off                                       | close drawer                          |
| `'default'`                      | stock full-page controls (Save Draft + Publish, or autosave + Publish)               | on (`drawerDefault`)                      | **reload** (stay open, like upstream) |
| `'createEdit'`                   | create: **Save Draft + Publish** (labels via `createLabels`); edit: lone **Publish** | create: off · edit: on (`createEditEdit`) | close drawer                          |

Because the absent default is `'saveAndAdd'`, every existing relationship drawer is unchanged. The mode is **per-drawer, not per-collection**: `products` autosaves but its series "New Product" relationship drawer stays `'saveAndAdd'`; only varig's offer drawers opt into `'createEdit'`.

**Why `'createEdit'` splits create vs edit.** Autosave needs a document id. A create drawer has none — #45 skips the server-side auto-draft (`!drawerSlug` in `Document/index.tsx`), so autosave would spin forever on "Saving…". So create uses explicit Save Draft + Publish buttons (write on click, no auto-draft); edit has an id, so autosave runs and the controls collapse to a lone Publish, like the full page (stays open after publish).

**`'default'` caveat.** `'default'` reproduces upstream button-for-button and is fully faithful for **non-autosave** drafts collections. For an **autosave** collection, upstream's autosave only works because the server auto-creates the draft — which #45 removed in drawers and the server view never receives `saveMode` to conditionally restore. So in a `'default'` autosave drawer the autosave indicator shows but won't persist; use `'createEdit'` for autosave collections. (Restoring the auto-draft would mean threading `saveMode` into `renderDocument` → `Document/index.tsx` and reintroduces the empty-draft-on-cancel litter #45 removed — deliberately deferred.)

Wiring details:

- Autosave gate: `(!isInDrawer || drawerDefault || createEditEdit) && …` on the `<Autosave>` render.
- Close-on-create-save (`DrawerContent.onSave`): `'default'` reloads via `getDocumentView(doc.id)`; the others `closeModal`.
- `SaveDraftButton` gained an optional `label?: string` prop (mirrors `PublishButton`); `DocumentControls` passes `createLabels.saveDraft`/`.publish` to the Fallback buttons. When the collection registers a **custom** PublishButton (varig's cascade-publish), `RenderCustomComponent` renders the server-resolved element and can't receive a label prop, so that custom client component reads `useOptionalDocumentDrawerContext()?.drawerContext.createLabels.publish` itself (gated on `isCreateDrawer`).

History: v3.85.0.3 publish gate; v3.85.0.4 (autosave-in-_create_-drawer) **broken — do not use**; v3.85.0.5 `showSaveDraftButton` flag; v3.85.0.6 `fullSaveControls` boolean create/edit model; **v3.85.0.7** generalizes it to the `saveMode` enum above (current release). `fullSaveControls: true` is replaced by `saveMode: 'createEdit'`.

---

### 62. Dark is the default theme — no system/OS theme

**Files:** `packages/ui/src/providers/Theme/index.tsx`, `packages/next/src/utilities/getRequestTheme.ts`

Upstream's theme model is "light default + auto/system (prefers-color-scheme)". The product decision is **dark by default, with light as an explicit opt-in via the account menu, and no system theme at all**. Upstream's auto behavior also caused a **light-then-dark flash on every full page load** in our setup: the server can only honor the OS preference via the `Sec-CH-Prefers-Color-Scheme` client hint, which browsers withhold in non-secure contexts (dev over plain HTTP / a LAN hostname) and don't send on the first paint. So SSR fell back to light, then the client's `matchMedia` flipped it to dark after hydration.

Changes:

- **`defaultTheme` is now `'dark'`** (was `'light'`) and is hoisted above `getTheme` so the client resolver can reference it.
- **`getTheme` (client):** an absent/invalid theme cookie resolves to `defaultTheme` instead of `window.matchMedia('(prefers-color-scheme: dark)')`.
- **`setTheme('auto')` (client):** still clears the cookie, but reverts to `defaultTheme` rather than reading the OS. (Varig's account menu only offers light/dark, so this path is effectively dead, but kept consistent.)
- **`getRequestTheme` (SSR):** drops the `Sec-CH-Prefers-Color-Scheme` header branch entirely. Theme is resolved from a pinned `admin.theme` or the explicit theme cookie only, else `defaultTheme`. This makes the server-rendered `data-theme` deterministic — no flash.

Net effect: with no cookie, both SSR and client render dark immediately and agree, so there's no flash; the menu's light choice writes the cookie and is honored on the next SSR. The now-unused `Accept-CH` / `Critical-CH` client-hint response headers in `withPayload.js` are harmless and left in place (removing them is optional cleanup).

---

### 63. `urlParam` supports `hasMany` fields — coerce a single query value into an array

**Files:** `packages/ui/src/forms/fieldSchemasToFormState/index.tsx`, `packages/next/src/views/Document/index.tsx`

Extends the field-level URL parameter defaults (#10) so a `hasMany` field can be seeded from a single query param. A URL query value is always a scalar string, but a `hasMany` field (a relationship/array list) needs an array — so before #63, `?products=<id>` was silently dropped on create (a string isn't a valid hasMany value). Now a single urlParam value targeting a `hasMany` field is coerced into a one-element array (`['<id>']`); values that are already arrays and all scalar (non-hasMany) fields are untouched.

Both seed paths are covered, mirroring #10:

- **Form-state stamp** (`fieldSchemasToFormState`) — the `urlParamToFieldPath` map now records each field's `hasMany` flag alongside its path, and the apply step wraps a scalar value when `hasMany` is true. (Covers non-autosave create renders.)
- **Autosave create-data merge** (`Document/index.tsx`) — after the `{ ...initialData, ...defaultValues }` merge, a walk over the collection's fields coerces any `hasMany` urlParam value into an array (and remaps the query-param key to the field name when they differ). This is the live path for autosave collections, which create the draft server-side and redirect before the form renders.

Motivating use: the varig "Create New Bundle" CTAs on a product's Sell tab pass `?kind=bundle&products=<id>` so the new bundle is born with that product already in its "What's Included" relationship list.

---

### 64. Preserve the URL fragment across the post-create redirect

**Files:** `packages/ui/src/views/Edit/index.tsx`

When an autosave collection is created, the Edit view redirects from the create URL to the new doc's edit URL (`router.push`) once the first save returns an id. The redirect target was built fragmentless — `/collections/<slug>/<id>[?locale=]` — so any URL hash on the create URL was silently dropped on the hop.

That hash is meaningful: Payload's `Tabs` field reads `window.location.hash` on mount (and via a `hashchange` listener) to auto-select the tab whose `hash` matches. A create URL like `…/create?kind=bundle&products=<id>#products` should land the new bundle on its "What's Included" tab — but the fragment never survived the redirect, so the doc always opened on the first tab.

Fix: capture `window.location.hash` just before building `redirectRoute` and append it to the path. Empty string when there's no fragment (unchanged behavior for every normal create). Sibling to #63: #63 seeds the doc from the query, #64 lets the same create URL land it on the relevant tab.

Motivating use: the varig "Create New Bundle" flow drops its transient "product added" banner + its `localStorage` handoff in favor of `…?kind=bundle&products=<id>#products` — the product visibly sitting in the pre-selected "What's Included" list is the confirmation, no client glue.

---

### 65. Preserve sticky query params (prefixed `_`) across the server-side post-create redirect

**Files:** `packages/next/src/views/Document/index.tsx`

For **autosave** collections, the create page creates the draft server-side and redirects to the new doc's edit URL via `next/navigation.redirect()`. That redirect URL was built bare (path only), so any query param on the create URL was lost. This change appends query params prefixed with `_` to the redirect URL. Create-page-only params (`kind=`, `products=`, etc.) are NOT prefixed and are dropped as before. The URL fragment (`#...`) is preserved automatically by the browser across HTTP redirects — no handling needed.

Any feature can add a `_`-prefixed param to the create URL and read it on the edit page after the redirect — no per-param fork changes needed.

Scope: server-side (autosave) path only. The client-side `onSuccess` redirect (`packages/ui/src/views/Edit/index.tsx`) is NOT touched — autosave collections never reach it (the server `redirect()` fires first), and no non-autosave create flow currently uses sticky params. Sibling to #64, which preserves the fragment on the client redirect.

Motivating use: the varig "Create New Bundle" flow adds `_fromProduct=true` to the create link (offers is an autosave collection, so the server redirect carries it). The bundle edit page reads it to fire a one-shot toast with the product's name, then strips it via `history.replaceState` so it can't re-fire on refresh.

---

### 66. `admin.bare` on group fields — suppress chrome (border/padding/margin)

**Files:** `packages/ui/src/fields/Group/index.tsx`, `packages/ui/src/fields/Group/index.scss`

A new `admin.bare: true` option on `type: 'group'` fields that suppresses the group's visual chrome — border, padding, negative margins, gutter indent — via a single `--bare` modifier class. The group renders as a bare container for its child fields, useful when nesting a group inside a `type: 'row'` for side-by-side layouts where the group's border/padding would break the flush row alignment.

Before this, consumers zeroed out chrome via inline `admin.style` overrides (`border: 'none', padding: 0, ...`), which is fragile against Payload DOM/CSS upgrades — the inline style targets specific CSS properties that a new Payload version could rename or restructure. `admin.bare` is a semantic opt-in that survives upgrades because it controls the class, not the CSS properties.

Implementation: one new class `group-field--bare` added to the component's className array (gated on `admin.bare`), and one SCSS rule that zeroes `margin`, `padding`, and `border`. No effect on groups that don't set `bare: true`.

### 67. Close X button on ConfirmationModal + export CloseModalButton

**Files:** `packages/ui/src/elements/ConfirmationModal/index.tsx`, `packages/ui/src/elements/ConfirmationModal/index.scss`, `packages/ui/src/exports/client/index.ts`

Adds a close X button (using the existing `CloseModalButton` component) to the top-right corner of every `ConfirmationModal`. The button is positioned absolute inside `confirmation-modal__wrapper` (which is already `position: relative`). Also exports `CloseModalButton` from `@payloadcms/ui` so consuming apps can use it on raw `<Modal>` instances.

Before this, `ConfirmationModal` had no X — only Cancel + Confirm buttons in the footer. Users expecting a top-right close affordance had to find the Cancel button. The existing `CloseModalButton` component was already used by the List drawer header but was not exported or used in modals. The button uses `tabIndex={-1}` so the focus-trap skips it on open (Cancel or first input gets initial focus instead); keyboard users Tab past it, mouse/Esc users still reach it. Both `CloseModalButton` and the Confirm button are `disabled={confirming}` during processing — prevents closing mid-action. `CloseModalButton` now accepts a `disabled` prop. The Drawer's two close buttons (overlay + header X) also received `tabIndex={-1}` for the same focus-stealing fix.

### 68. `destructive` prop on ConfirmationModal + `error` button style

**Files:** `packages/ui/src/elements/ConfirmationModal/index.tsx`, `packages/ui/src/elements/Button/index.scss`

Adds an optional `destructive?: boolean` prop to `ConfirmationModal`. When `true`, the confirm button renders with `buttonStyle="error"` — a tinted red style (transparent bg, `--theme-error-500` border + text, `--theme-error-50` hover bg) matching the consuming app's `variant="destructive"` Button. The cancel button is unaffected (stays `secondary`). Also adds the `.btn--style-error` SCSS class to the Button component — the `error` value existed in the TypeScript types but had no corresponding SCSS, so it was effectively unstyled before this. The disabled state mutes to `--theme-error-250` border + text with no hover bg.

The consuming app (varig) pairs this with its existing `variant="destructive"` on raw `<Modal>` confirm buttons — both use `--theme-error-*` vars for the same red in light + dark.

### 69. PanelRight icon for Live Preview toggler (frees up Eye)

**Files:** `packages/ui/src/icons/PanelRight/index.tsx` (new), `packages/ui/src/icons/PanelRight/index.scss` (new), `packages/ui/src/elements/LivePreview/Toggler/index.tsx`

Replaces the `EyeIcon` in the Live Preview toggler with a new `PanelRightIcon` — a toggleable side-panel glyph (outlined rectangle + divider when inactive; right pane filled when active). The toggler's behavior is unchanged (same `active={isLivePreviewing}` prop, same aria-label/title strings); only the glyph changes.

Motivation: the consuming app (varig) standardizes on `Eye` = "open the storefront in a new browser tab" across its list / row / picker surfaces. Payload's Live Preview toggler was _also_ an `Eye`, producing two Eye glyphs on the document edit page with different meanings (toggle the in-editor iframe pane vs. open the storefront in a new tab). Swapping the pane toggler to `PanelRight` removes the collision — `Eye` is now free for the consuming app's storefront-preview affordance everywhere, and the pane toggler reads honestly as "toggle the side panel." `EyeIcon` itself is unchanged and remains available for any other consumer.

The icon follows the fork's existing hand-drawn SVG icon pattern (viewBox `0 0 16 16`, theme-driven `stroke`/`fill` classes via `currentColor`, `active` prop mirroring `EyeIcon`'s shape) — no new icon-library dependency.

---

### 70. Tabs field: skip no-op hash `replaceState` (Next server-action-queue wedge)

**Files:** `packages/ui/src/fields/Tabs/index.tsx`

The tab-change handler always called `window.history.replaceState` — `#<hash>` for hash tabs, `pathname + search` for hash-less tabs — and always dispatched `admin:hashchange`. When the write changed nothing (clicking the hash-less default tab on a hash-less URL, or re-clicking the already-active tab), that was a gratuitous `replaceState` through Next's history wrapper.

That matters because Next's wrapper schedules router bookkeeping on every call, and a no-op history write colliding with another history write in the same React commit can **wedge Next's server-action queue**: pending server-action fetches never dispatch (no request, no error — a promise that never settles), and subsequent client navigations run against the corrupted router state. Diagnosed in the consuming app (varig) 2026-07-02 via instrumented Playwright: an embed's mount-time URL-mirror write colliding with this handler's hash write froze every click-mounted tab panel's data fetch. The consuming app guarded its own writers; this entry closes the fork's half.

Fix: compute `nextHash` (`#<hash>` or `''`), and only when `window.location.hash !== nextHash` perform ONE `replaceState` of `pathname + search + nextHash` and dispatch `admin:hashchange`. Same-hash clicks now touch nothing — subscribers are already in sync, so skipping the announce event is correct by construction. Real tab transitions (including clearing the hash when moving to the default tab) behave exactly as before.

---

### 71. DocumentInfo: `externalSaving` — native save feedback for out-of-band writers

**Files:** `packages/ui/src/providers/DocumentInfo/types.ts`, `packages/ui/src/providers/DocumentInfo/index.tsx`, `packages/ui/src/elements/Autosave/index.tsx`

The `Autosave` element is both worker and display: it POSTs the form when form state changes, and renders "Saving…" / "Last saved X ago" in the document controls. Custom elements that write the document OUTSIDE the form (the consuming app's canvas editors save drafts through their own server actions — the form is deliberately not trusted with those blobs) could already update the timestamp via the public `setLastUpdateTime`, but the transient "Saving…" state was a private `useState` inside `Autosave` — unreachable, so out-of-band saves showed no native feedback and consumers duplicated their own indicators.

Fix: `DocumentInfo` gains `externalSaving: boolean` + `setExternalSaving` (plain state, exposed on the context). `Autosave` renders its saving indicator when `saving || externalSaving` and suppresses the "Last saved" line while either is up. Writers raise the flag when a save starts, clear it when the save settles, and pair it with `setLastUpdateTime` (+ the existing version-count setters) on success. Purely additive — consumers that never set the flag see identical behavior.

---

### 72. `hideCollectionLabel` on Upload field — suppress the collection pill for polymorphic relationTo

**Files:** `packages/ui/src/fields/Upload/Input.tsx`, `packages/ui/src/fields/Upload/index.tsx`

`UploadInput` hard-wires `showCollectionSlug={Array.isArray(relationTo)}` on both selected-card renderers (`UploadComponentHasOne` / `UploadComponentHasMany`): any polymorphic (array) `relationTo` shows a collection pill on the selected card. For a single-member polymorphic array — a field kept as `['media']`-style array purely to preserve the stored `{ relationTo, value }` shape — the pill is pure noise (every selectable doc is from the same collection).

Fix: new optional `hideCollectionLabel?: boolean` prop (default `false`) on `UploadInputProps` and on `UploadComponent`, threaded through the same direct-prop path as the existing `allowedMimeTypes` / `onInvalidFile` fork additions (change #11): a consumer's custom field component passes it alongside its other props and `UploadComponent` forwards it to `UploadInput`, where both `showCollectionSlug` sites become `!hideCollectionLabel && Array.isArray(relationTo)`. Purely additive — consumers that never pass it see identical behavior.

Motivating use: the consuming app (varig) narrows a polymorphic curriculum source field to `['files']` in its upload wrapper; without the opt-out every selected card carried a "Media" pill.

---

### 74. `BlocksSelectionContext` — runtime row-selection mode for Blocks fields

**Files:** `packages/ui/src/fields/Blocks/SelectionContext.tsx` (new), `packages/ui/src/fields/Blocks/BlockRow.tsx`, `packages/ui/src/fields/Blocks/index.scss`, `packages/ui/src/exports/client/index.ts`

A consuming app can put a blocks field's rows into SELECTION MODE at runtime by
wrapping the field in `BlocksSelectionProvider` (exported from
`@payloadcms/ui` with `useBlocksSelection` + the `BlocksSelectionContextValue`
type). While `active`:

- the drag handle gives way to a `CheckboxInput` in the same slot (drag is
  suspended — `dragHandleProps` not passed); the CHECKBOX is the only
  selection affordance
- the header keeps its NORMAL collapse behavior (click toggles open/closed,
  chevron stays) — the checkbox wrapper re-enables pointer events above the
  full-header toggle button (the same pattern `SectionTitle`'s input uses)
  so selecting never collapse-toggles; shift-click reaches
  `toggle(path, rowId, { shiftKey })` via a passive capture ref for ranges
- row actions (`⋯`) are suppressed
- rows are identified by `(parentPath, row.id)`, so NESTED blocks fields
  (rows inside a section row's own blocks field) participate under one
  provider without id collisions
- `__row--selecting` / `__row--selected` classes style the mode (selected
  rows tint via theme elevation vars)

Selection STATE lives entirely in the consuming app — the context is a pure
conduit and holds nothing. The DEFAULT context is inactive, so every blocks
field without a provider renders byte-identically to before this change; no
`admin.*` config flag, no `types.ts` change, no import-map impact.

Single-instance caution (the #54 focus-trap lesson): the provider and the
`BlockRow` consumer must resolve to ONE compiled copy of this module — import
from `@payloadcms/ui` and verify the consuming bundle doesn't inline a second
instance.

(The interaction model was revised during live QA from an earlier
header-click-selects design: keeping the stock collapse toggle proved more
important than a bigger select target — a suspended toggle made collapsed
sections unopenable, and the pointer-transparent header needed re-enabling
just to receive clicks. The checkbox-only model needs neither.)

Future: `ArrayRow` can adopt the identical pattern if array fields ever need
selection; deliberately not built until a consumer exists.

```tsx
// Consuming app (e.g. a bulk-edit toolbar around a blocks field):
<BlocksSelectionProvider value={{ active, isSelected, toggle }}>
  {/* the blocks field renders inside */}
</BlocksSelectionProvider>
```

### 73. `DocumentTitle.setTitleOverride` — app-supplied rendered document title

**Files:** `packages/ui/src/providers/DocumentTitle/index.tsx`

The displayed document title is derived from a STORED field (`admin.useAsTitle`) by `formatDocTitle`, so it can only ever be one language. A document whose stored title is a fixed internal literal — a scaffolded singleton, a system-minted doc — therefore renders that literal to every admin regardless of their language, and no existing seam can change it: there is no `Title` slot in `admin.components.edit` (the slots are exactly `beforeDocumentControls`, `DeleteButton`, `editMenuItems`, `PreviewButton`, `PublishButton`, `SaveButton`, `SaveDraftButton`, `Upload`, `Status`), and the public `setDocumentTitle` is not a seam either: the provider's own `useEffect` recomputes `formatDocTitle` on every `data` / language change, and `SetDocumentTitle` re-derives from form state on every keystroke, so an app-supplied value is clobbered on the next render.

Fix: `DocumentTitleProvider` gains a second, higher-precedence layer — `titleOverride` state plus `setTitleOverride(string | null)` on the context — and publishes `title: titleOverride ?? derivedTitle`. Nothing else changes: `setDocumentTitle` and the recompute effect still own the derived layer, and a `null` override (the default) means every collection that never calls the setter behaves exactly as before. Purely additive, same shape as change #71's `externalSaving` on `DocumentInfo`: a provider-level state + setter that lets a consuming app drive native chrome instead of duplicating it.

Because the override lands in the provider rather than in one renderer, it reaches every consumer of `useDocumentTitle().title` at once — the controls-bar `RenderTitle` (`showTitleInControls`, change #18), the `SetDocumentStepNav` breadcrumb, the `DocumentDrawer` header, and the delete / permanently-delete / restore / schedule-publish modals — so the document reads with ONE name everywhere. A `Title` component slot would have been a much larger diff (core config types + client config + `renderDocument` + the Edit view + `DocumentControls`), server-rendered only, and would have fixed the controls bar while leaving the breadcrumb and the modals on the stored literal.

Consumers set it from any client component mounted inside the document (e.g. a `beforeDocumentControls` component that renders `null`):

```tsx
const { setTitleOverride } = useDocumentTitle()
const isHome = useFormFields(([fields]) => fields?.type?.value === 'home')

useEffect(() => {
  if (!isHome) return
  setTitleOverride(t('custom:admin.collections.pages.homeTitle'))
  return () => setTitleOverride(null)
}, [isHome, setTitleOverride, t])
```

Motivating use: the consuming app (varig) scaffolds each storefront's home page as a `pages` doc with the hard-coded English `title: 'Storefront'`. The stored literal must stay (it is what the API, exports and any non-admin reader see), but a pt-BR merchant has to read "Vitrine". The override renders the localized label in the admin while the stored value is untouched.

### 75. `admin.disableFormData` — per-document omission of a field from form submission

**Files:** `packages/payload/src/fields/config/types.ts`, `packages/payload/src/admin/forms/Form.ts`, `packages/payload/src/fields/config/client.ts`, `packages/payload/src/utilities/reduceFieldsToValues.ts` (+ new spec), `packages/ui/src/utilities/reduceFieldsToValuesWithValidation.ts` (+ new spec), `packages/ui/src/forms/fieldSchemasToFormState/addFieldStatePromise.ts` (+ new spec `disableFormDataOption.spec.ts`)

Payload's form runtime submits every data field's current form-state value —
including fields hidden by `admin.condition`, whose page-load values ride along
unchanged. A field that is ALSO written out-of-band (server actions, a custom
editor surface) therefore gets clobbered on any doc-form save: the form
resubmits the stale rows it loaded with. The existing internal escape hatch,
the form-state `disableFormData` flag honored by `reduceFieldsToValues` /
`reduceFieldsToValuesWithValidation`, cannot express this: for array/blocks
fields it is already `true` whenever rows exist (the parent's value is just the
row count) and the actual row data submits via the `<path>.N.*` child keys,
which nothing filters.

New opt-in field config, on all data-affecting field types:

```ts
admin: {
  disableFormData?: boolean
    | ((args: { blockData: Data | undefined; data: Data; siblingData: Data }) => boolean)
}
```

When it resolves `true` for the current document, the field's value AND its
entire subtree are excluded from every admin form submission — manual save,
publish, autosave, drawer saves all funnel through the same two reduce
utilities. Mechanism, three additive pieces:

- **Evaluation** (`addFieldStatePromise`, inside the data-affecting branch):
  runs server-side on every form-state build — initial render and every
  `buildFormState` refresh — with `data` = full document data, `siblingData` =
  the field's sibling data, `blockData` = nearest parent block. Synchronous,
  server-only (stripped from the client config via
  `serverOnlyFieldAdminProperties`, like `condition`).
- **New form-state marker** `FieldState.disableFormDataSubtree` — stamped
  explicitly `true`/`false` whenever the option is configured (so
  `mergeServerFormState`'s shallow spread tracks per-document flips in both
  directions), absent otherwise (zero wire/behavior change for every field not
  using the option). Distinct from `disableFormData` because that flag's
  existing semantics (drop the parent key only, children still submit) must
  stay untouched for arrays/blocks.
- **Subtree filtering** in `reduceFieldsToValues` (payload) and
  `reduceFieldsToValuesWithValidation` (ui): a marked key and every
  `<key>.`-prefixed descendant are dropped from submitted data (omitted keys
  contribute neither values nor validity); `ignoreDisableFormData: true`
  bypasses the marker exactly as it bypasses `disableFormData`, so
  `buildFormState`'s full-data reconstruction keeps seeing everything.

Deliberately NOT touched: `admin.disabled` semantics, the global default that
condition-hidden fields keep submitting their data, `getSiblingData` /
`getDataByPath` (custom components and client-side consumers still see the
field's data), and rendering — the field renders/hides per its normal
condition; only the submission changes. Because the marker sits on the parent
key and filtering is prefix-based, rows added client-side while the option is
active are omitted too.

Caveat: an omitted field simply doesn't appear in the request body, so the
server keeps the stored value (standard partial-update semantics) — on CREATE
this means the field lands as its default/empty. Live Preview windows also
receive the reduced data, so a preview of a doc where the option resolves true
falls back to the stored value for that field rather than the (stale) in-form
rows — an improvement for the motivating case.

Motivating use: varig's `products.curriculumItems` blocks field. In
Structured Learning mode the Curriculum Studio owns those rows through server
actions while the doc form hides them behind a tab condition; any form save
(title edit, autosave, publish) used to resubmit the page-load rows over the
studio's writes. varig sets
`admin.disableFormData: ({ data }) => data?.type === 'curriculum' && data?.curriculumMode === 'structuredLearning'`
on the field; every other curriculum mode keeps the stock form-based builder,
whose in-form edits submit exactly as before.

**Re-ported in #112 (v3.90.2).** Upstream 3.90 short-circuits condition-hidden fields before the data-affecting branch and submits their whole value at the field's own path. The `disableFormDataSubtree` stamp is now written in that early-return branch too (same guard), so a condition-hidden, out-of-band-written field is still omitted on save.

### 76. Tabs field: `__after-tabs` right-side portal slot on the tab row

**Files:** `packages/ui/src/fields/Tabs/index.tsx`, `packages/ui/src/fields/Tabs/index.scss`

The Tabs field's tab row (`tabs-field__tabs-wrap > tabs-field__tabs`) owns a
full row of chrome but uses only its left side; consuming apps that want a
right-aligned toolbar on that row (varig portals its canvas builder's simulate
bar + undo/redo/history cluster there, reclaiming a row of vertical space) had
no target short of duplicating the whole Tabs field.

New zero-API portal target: inside `__tabs-wrap`, after `__tabs`, the field now
renders an empty

```tsx
<div
  className="tabs-field__after-tabs"
  id={`after-tabs-${(path || 'tabs').replace(/\./g, '__')}`}
/>
```

**Id scheme:** `after-tabs-<path>` where `<path>` is the tabs field's own
`path` prop with dots flattened to `__` (Payload's standard `field-…` id
flattening). A top-level unnamed tabs field's path is its positional segment
(e.g. `_index-5`), a nested/named one carries its dotted path — so multiple
tabs fields on one document never collide. The id is deterministic per
(document form, field path); the same collection opened in a DocumentDrawer
over itself repeats the path, so consumers that can mount inside drawers
should resolve THEIR field's slot by ancestor scoping —
`element.closest('.tabs-field')` → `':scope > .tabs-field__tabs-wrap > .tabs-field__after-tabs'`
— rather than a document-wide id lookup.

**SCSS:** `__tabs-wrap` becomes a flex row (`justify-content: space-between;
align-items: center` — overflow-x scrolling and `margin-bottom` unchanged).
`__tabs` trades `min-width: 100%` for `flex: 1 0 auto`: the same full-width
fill (its `border-bottom` underline still reaches the slot), without pushing
the slot out, and no shrink so an overflowing tab set still scrolls the wrap.
The slot itself is `align-self: stretch; display: flex; align-items: center;
flex-shrink: 0` with its own matching `border-bottom` and
`padding-right: var(--gutter-h)`, so the underline runs continuously edge to
edge whether the slot is empty (every tabs field renders it; empty = one
gutter-width bordered strip, visually identical to before) or populated.

Constraint for consumers: keep slot content no taller than the tab row (the
tab buttons' `%h4` + `base(1)` padding ≈ 45px; a 32px control row fits) — a
taller slot would center the `__tabs` block and detach the active-tab
indicator from the underline by the difference.

No config API, no behavior change to tab switching, hashes, conditions, or
drawers.

---

### 77. CSS variables for the spacing above a document's tab row

**Files:** `packages/ui/src/elements/DocumentFields/index.scss`, `packages/ui/src/fields/Tabs/index.scss`

The dead space above a document's tab row is the sum of two hard-coded
constants: `.document-fields__edit { padding-top: calc(var(--base) * 1.5) }`
(~30px) and `.tabs-field { margin-top: base(2) }` (~40px). A consuming app
that wants a tighter document header (varig compacts the ~70px to ~15px on
its admin edit views) had to override both rules at matching specificity
inside `@layer payload-default`.

Both values are now CSS variables with their current values as defaults —
zero behavior change for consumers that don't set them:

```scss
.document-fields__edit {
  padding-top: var(--doc-edit-padding-top, calc(var(--base) * 1.5));
}
.tabs-field {
  margin-top: var(--tabs-field-margin-top, #{base(2)});
}
```

Every other rule in both files is untouched (the sidebar's own
`padding-top: calc(var(--base) * 1.5)` in `__sidebar-fields` deliberately
stays hard-coded — the variable governs the edit column only). No config
API, no markup change.

---

### 78. Tabs field: `?tab=<slug>` replaces the URL hash (typed `slug`, SSR-correct, condition-aware)

**Files:** `packages/payload/src/fields/config/types.ts`, `packages/ui/src/fields/Tabs/index.tsx`, `packages/ui/src/fields/Tabs/resolveTabIndex.ts` (+ `.spec.ts`), `packages/ui/src/elements/DocumentDrawer/types.ts`, `packages/ui/src/views/Edit/index.tsx`, `packages/next/src/views/Document/index.tsx`, `packages/ui/src/utilities/buildClientFieldSchemaMap/traverseFields.ts` (the rich-text schema-map loop told a Block from a Tab by `'slug' in x` — now also requires no `name`/`label`, since tabs may carry a slug)

Supersedes #8 (hash-based tab navigation) and #57 (`admin:hashchange`), and the
hash halves of #64 and #70. #59 (drawer scoping), #60 (tab-level condition),
#65 (sticky `_` params) and #76 (tab-row slot) carry unchanged.

**Why.** The hash lived only in the browser: the server never saw it, so every
deep-linked tab rendered the FIRST tab in the SSR HTML and flipped after
hydration (a visible jump, a wasted first paint, and — for tabs that host
lazy-booting embeds — a boot that could only start post-hydration). The hash
also collided with in-page anchors, needed a custom announce event
(`admin:hashchange`) because `replaceState` is silent, and required three
client-side effects (initial selection, `hashchange` listener, dependency-less
per-render re-derive) to stay in sync.

**Config.** The untyped `(tab as any).hash` becomes a typed `slug?: string` on
`TabBase` (so `NamedTab`, `UnnamedTab` and `ClientTab` all carry it). No
`hash` alias. `hideTabs` (#58) now keys off `slug`.

**Selector.** The query param `tab`: `…/collections/products/<id>?tab=page`.
One derivation, identical on server and client (`resolveTabIndex.ts`):

1. `useSearchParams().get('tab')` → `indexOfSlug(tabStates, slug)` — the
   FIRST tab whose slug matches **and whose condition passes** (the old code
   bailed on the first slug match even when hidden). Condition-exclusive
   tabs may therefore share a slug (varig: a create-form Details tab and an
   edit-form Content tab are both `content`).
2. else the local click state, if that tab is still visible (slug-less tabs
   never touch the URL);
3. else the first visible tab.

The addressed tab is in the SSR HTML — no hydration flip. Inside a
`DocumentDrawer` the param is never read or written (#59). A tabs field none
of whose tabs carry a slug never touches the URL at all. Multiple tabs fields
on one document resolve `tab` independently; a non-matching field falls back
to its first visible tab.

**Write path** (`handleTabChange`): rebuild `URLSearchParams(location.search)`,
set/delete `tab`, `pathname + ?qs + location.hash` (the fragment passes
through untouched — it is an in-page anchor now, never a tab), and only when
the URL actually changes, `history.replaceState` (a tab is a lens, not a
destination — Back leaves the document, it never steps through tabs). The #70
identical-URL guard is kept verbatim: it is the anti-wedge invariant for
Next's server-action queue. The click also sets local state marked "in
flight" (`wrote`) so the switch renders immediately instead of waiting on
Next's async search-param sync; when the router reflects the write the mark
clears, and any OTHER change of the param (popstate, a Next navigation,
another field's write) drops the stale click — the URL is the truth.

**Events.** `payload-tab-change` (#22) now fires whenever the DERIVED index
changes — click, popstate, Next navigation — not only on click; the detail
gains an additive `slug`. `admin:hashchange` is no longer emitted. Consumers
that want to observe tab state subscribe to `payload-tab-change` + `popstate`
and read `location.search`.

**Redirects.** The client post-create redirect (`views/Edit`, was #64)
carries `?tab=` (and still the fragment) onto the new doc's URL; the server
autosave redirect (`views/Document`, #65) treats `tab` as sticky beside the
`_`-prefixed params. `handleAuthRedirect` already round-trips the full query
through `?redirect=`, so a login bounce keeps the tab for free (the hash
never survived that hop).

**RULE for consumers (the SSR contract).** Never gate a field server
component's output on the tab — every field renders on every doc load
(`buildFormState({ renderAllFields: true })`), and intra-session tab switches
are client-only (no server round-trip). Server-rendered data is at most a
HINT for the tab the URL addresses; the client keeps its own fetch for
anything that must be fresh after a switch.

**Tests.** `resolveTabIndex.spec.ts` (vitest `unit` project): slug → index,
condition-aware first match (both exclusivity directions), unknown/hidden/
empty slug → null, the fallback chain, and the in-flight click preference.

---

### 80. `admin.components.edit.Title` — app-supplied document title slot on DocumentControls

**Files:** `packages/payload/src/admin/views/document.ts` (`TitleClientProps` / `TitleServerProps` / `TitleServerPropsOnly`), `packages/payload/src/admin/types.ts` (`DocumentSlots.Title` + type exports), `packages/payload/src/collections/config/types.ts` (`admin.components.edit.Title`), `packages/payload/src/bin/generateImportMap/iterateCollections.ts`, `packages/next/src/views/Document/renderDocumentSlots.tsx`, `packages/ui/src/views/Edit/index.tsx`, `packages/ui/src/elements/DocumentControls/index.tsx`. SCSS untouched.

(#79 — page width tiers — was cut and reverted the same day; the number is retired.)

**Why.** The document title in the controls bar (`RenderTitle`, gated by `showTitleInControls`) is Payload's own: it reads `useAsTitle`, falls back to `ID: <hex>` for an unnamed doc, and is inert. An app that wants the title to BE the identity control (rename in place, a placeholder noun instead of the id, a link editor beside it) had to turn `showTitleInControls` off and portal its own control into `.doc-controls__content` from a `beforeDocumentControls` component — a DOM-lookup workaround that depends on the bar's class names and on the render order of a sibling slot. Complements #73 (`setTitleOverride`), which re-titles Payload's OWN renderers; this replaces the controls-bar renderer wholesale.

**Config.** Collection-level `admin.components.edit.Title?: PayloadComponent<TitleServerProps, TitleClientProps>`. Client props: `{ collectionSlug, id?, isEditing }` (`isEditing` = the doc exists; `false` on the create view). Server props: the standard `ServerProps`. Collections only — a global's title is its label.

**Render.** `renderDocumentSlots` renders it into `DocumentSlots.Title`; `DefaultEditView` threads it through `customComponents`; `DocumentControls` renders it in `.doc-controls__content` **in place of** `RenderTitle`:

- rendered on the edit view AND the create view (the app decides what an unsaved document is called);
- **never inside a DocumentDrawer** — the drawer header already carries the title (#43), so the slot is skipped when `isInDrawer`;
- when it renders, the "Creating new <Label>" meta line yields to it exactly as `showTitleInControls: true` makes it yield to `RenderTitle`;
- absent → behavior is byte-identical to before (`showTitleInControls` + `RenderTitle`).

**Import map.** `iterateCollections` registers the component like the other `edit.*` slots.

### 81. `admin.hideWhenSingle` on the Tabs field — no tab bar when only one tab is visible

**Files:** `packages/payload/src/fields/config/types.ts` (`TabsFieldAdminExtras`, threaded into `TabsField.admin` + `TabsFieldClient.admin`), `packages/ui/src/fields/Tabs/index.tsx`. SCSS untouched.

**Why.** A tabs field whose tabs carry `admin.condition`s can end up with exactly one tab passing — a strip with a single tab is chrome without a choice (varig's pages: the Card tab is public-kind-only, so home / lesson / collection pages showed a lone "Page" tab). Payload always draws the bar when the field renders; the only app-side escape was a condition on the whole tabs field plus a duplicated standalone field for the other kinds.

**Config.** `admin.hideWhenSingle?: boolean` on the tabs field (opt-in, default `false` = unchanged behavior). Passes to the client like any other admin boolean.

**Render.** When the flag is set and at most one tab passes its condition, the field renders the active tab's content without `.tabs-field__tabs-wrap` — no tab headers and **no `__after-tabs` slot (#76)**, so consumers that portal into that slot must fall back to their own row when it is absent (varig's inline canvas already does). The field gets `.tabs-field--bar-hidden` for styling hooks. Zero visible tabs still hides the whole field (`--hidden`, as before); two or more visible tabs render the bar exactly as before. Fields without the flag are byte-identical.

### 86. Tabs: `hideWhenSingle` hides the LABELS, not the row

**Files:** `packages/ui/src/fields/Tabs/index.tsx`, `packages/ui/src/fields/Tabs/index.scss`. Revises #81.

**Why.** #81 read "a strip with a single tab is chrome without a choice" and removed the whole bar — taking the `__after-tabs` slot (#76) with it. That was too much: the ROW has a second job. In varig a container page's row carries the canvas's tab-scoped controls (undo / redo / history / navigator / full screen, and a collection page's own lifecycle pill and Publish), so hiding the row pushed exactly those hosts back onto a dedicated band of their own. The thing that is chrome-without-a-choice is the lone LABEL and its active indicator, not the row it sits on.

**Config.** Unchanged: `admin.hideWhenSingle?: boolean`, opt-in, default `false`.

**Render.** When the flag is set and at most one tab passes its condition, `.tabs-field__tabs` (the buttons + the indicator) is not rendered; `.tabs-field__tabs-wrap` and its `__after-tabs` slot still are. The field gets `.tabs-field--labels-hidden` (replacing `--bar-hidden`, which no longer describes anything). SCSS: under that class the slot takes `flex: 1 0 auto; justify-content: flex-end`, since with the labels gone it is the row's only child and `space-between` would park it at the left; it keeps the border-bottom, so the row still carries the underline. Zero visible tabs still hides the whole field (`--hidden`). Two or more visible tabs, or no flag: byte-identical.

**Consumers.** #81's note that portal consumers must fall back when the slot is absent no longer applies to this case — the slot is always there when the field renders at all.

### 82. `ConfirmRenderer` — app-supplied renderer for every `ConfirmationModal`

**Files:** `packages/ui/src/providers/ConfirmRenderer/index.tsx` (new), `packages/ui/src/elements/ConfirmationModal/index.tsx`, `packages/ui/src/elements/DocumentStaleData/index.tsx` (rewritten on `ConfirmationModal`; its `index.scss` deleted), `packages/ui/src/exports/client/index.ts`, `test/locked-documents/e2e.spec.ts` (selector follow-up).

**Why.** A consuming app that standardizes its overlays on its own dialog primitive (varig: shadcn `AlertDialog` for every confirm it authors) still gets Payload's stock `ConfirmationModal` from the surfaces Payload owns — delete / bulk delete / unpublish / revert-to-published / duplicate / leave-without-saving / stale-data reload. Every confirm the merchant sees should look like one system; overriding each slot component just to swap the modal chrome is the wrong layer.

**Provider.** `ConfirmRendererProvider` (`renderer: (props: ConfirmationModalProps) => React.ReactNode | undefined`) + `useConfirmRenderer()`, exported from `@payloadcms/ui`. Register it through `admin.components.providers` — it then wraps every admin route. The renderer receives the full `ConfirmationModalProps` (now exported) including `modalSlug`, and is expected to keep the **modal bus semantics**: mount from `isModalOpen(modalSlug)`, dismiss through `closeModal(modalSlug)`, so callers that drive the slug externally (`openModal` / `toggleModal`, route-change close) keep working unchanged. Return `undefined` to fall through to the stock render for that call. Prefer returning a component element (`<MyConfirm {...props} />`) so the custom confirm's hooks live in their own render.

**`ConfirmationModal`.** Delegates to the renderer BEFORE its own `isModalOpen` early-return, so the custom overlay owns its mount/exit lifecycle. Also gains `hideCancel?: boolean` — a forced-decision confirm with no Cancel button and no close X (the stock render omits both; a custom renderer decides how to honor it).

**`DocumentStaleData`.** Rewritten as a `ConfirmationModal` (`hideCancel`, one primary Reload → `confirmLabel`, `className="document-stale-data"` kept for the e2e `h1` selector) so it inherits the renderer; the confirm is `#confirm-action` now (the spec's `#document-stale-data-reload` selectors updated). Behavior unchanged: `clearRouteCache()` then `onReload()`, and the modal closes through `ConfirmationModal`'s own confirm path.

**Reach.** Every in-tree `ConfirmationModal` consumer inherits the renderer: DeleteDocument, DeleteMany, DuplicateDocument, Status (revert to published), UnpublishButton, UnpublishMany, PublishMany, LeaveWithoutSaving, BulkUpload DiscardWithoutSaving, GenerateConfirmation, RestoreButton/RestoreMany, PermanentlyDeleteButton, ListEmptyTrashButton, ListSelection, the Folder-view confirms, QueryPresetBar, and DocumentStaleData. **`StayLoggedInModal` is the one exception**: `RootProvider` mounts it as a sibling of `children` (outside the app-provider subtree), so no app provider reaches it — it renders the stock modal. Unreachable in varig anyway (its sessions carry no JWT expiry, so the modal never opens).

### 83. DocumentControls ⋯ menu: destructive last, behind a divider

**Files:** `packages/ui/src/elements/DocumentControls/index.tsx`. SCSS untouched.

**Why.** The stock order was Duplicate → Delete → Unpublish → app entries: the one irreversible action sat in the middle of the list, one row above a recoverable one, with nothing separating it. Every other menu in the consuming app (varig) puts its destructive entry last behind a divider.

**Render.** The `PopupList.ButtonGroup` now reads: CopyLocaleData → Duplicate(s) → Unpublish (`UnpublishButton` / its custom slot) → `EditMenuItems` → **`PopupList.Divider` → Delete** (`DeleteDocument` / its custom slot). The divider renders only when the Delete entry does (`hasDeletePermission`). No other behavior changes.

### 84. `admin.components.edit.DocumentMenu` — app-supplied ⋯ menu on DocumentControls

**Files:** `packages/payload/src/admin/views/document.ts` (`DocumentMenuClientProps` / `DocumentMenuServerProps` / `DocumentMenuServerPropsOnly`), `packages/payload/src/admin/types.ts` (`DocumentSlots.DocumentMenu` + type exports), `packages/payload/src/collections/config/types.ts` (`admin.components.edit.DocumentMenu`), `packages/payload/src/bin/generateImportMap/iterateCollections.ts`, `packages/next/src/views/Document/renderDocumentSlots.tsx`, `packages/ui/src/views/Edit/index.tsx`, `packages/ui/src/elements/DocumentControls/index.tsx`. SCSS untouched.

**Why.** The per-entry slots (`DeleteButton`, `UnpublishButton`, `EditMenuItems`) let an app own the entries but not the menu: the trigger and the list stay Payload's `Popup`, so an app that renders every other menu with its own overlay primitive (varig: shadcn `DropdownMenu`, with the drawer focus bridge) gets one foreign-looking menu per document. The same shape as #80 (Title): a whole-block slot with a byte-identical fallback.

**Config.** Collection-level `admin.components.edit.DocumentMenu?: PayloadComponent<DocumentMenuServerProps, DocumentMenuClientProps>`. Client props: `{ collectionSlug, id?, isEditing }`.

**Render.** `renderDocumentSlots` renders it into `DocumentSlots.DocumentMenu`; `DefaultEditView` threads it through `customComponents`; `DocumentControls` renders it **in place of the whole `<Popup>` block** (dots trigger + `PopupList`) under the exact condition the stock menu renders (`showDotMenu && !readOnlyForIncomingUser` — so never in a create drawer, #45, and never for a read-only incoming user). The app owns every entry (duplicate / delete / unpublish / its own); the per-entry slots are not consulted when this slot is set. Absent → byte-identical to before.

**Import map.** `iterateCollections` registers the component like the other `edit.*` slots.

### 85. DocumentControls: the title truncates, the meta keeps its width

**Files:** `packages/ui/src/elements/DocumentControls/index.scss`.

**Why.** `.doc-controls__title` shipped `flex-shrink: 0` with no truncation, so a long document title claimed its full single-line width inside `.doc-controls__content` (`overflow: hidden`) and shoved the status meta past the clipped edge. varig carried this as an unlayered override in its admin `custom.css`; it belongs in the element.

**Render.** `&__title` gains `flex-shrink: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap` (RenderTitle sets the `title` attribute, so hover still shows the full text); `&__meta` gains `flex-shrink: 0` and its `width: 100%` becomes `width: auto` — v3.85.0.37 shipped `flex-shrink: 0` beside the old `width: 100%`, which made the meta claim the whole row and collapsed the (now shrinkable) title to zero on every edit page; v3.85.0.38 corrects it. The status badge always survives; the title takes what the meta leaves.

### 87. DocumentControls: the autosave status joins the publish cluster; the content box stops clipping vertically

**Files:** `packages/ui/src/elements/DocumentControls/index.tsx`, `packages/ui/src/elements/DocumentControls/index.scss`.

**Why.** Two things the controls bar got wrong for an app that renders its own identity in the `Title` slot (#80). (1) The `Autosave` status ("Saving…" / "Last saved less than a minute ago") rendered as the last `<li>` of `.doc-controls__meta`, i.e. INSIDE the content box beside the document's identity and its status, a sentence parked among badges. It is a fact about the Publish cluster — how fresh the draft the button would publish is — and reads there, at the cluster's left edge. (2) `.doc-controls__content` was `overflow: hidden` on a wrapper whose height is a fixed `--doc-controls-height` (56px), so anything an app hung above its title inside the box was cut off: a `FieldError` tooltip (23px tall, hung 31px above its anchor — `--position-top`'s -25px plus the caret's -6px translate) vanished entirely, which forced the consuming app to invent a second error vocabulary for the title.

**Render.** The `Autosave` element leaves `__meta` and mounts once (it PERFORMS the autosave, so it is never rendered twice) as `.doc-controls__autosave`, the first child of `.doc-controls__controls-wrapper`, before `__controls` (preview / publish) and the ⋯ menu. The visibility condition is unchanged (drafts enabled, save permission, autosave on, not a validated unsaved draft, not trashed, and never in a `createEdit` CREATE drawer). SCSS: `&__autosave` is `--theme-elevation-500`, `base(0.65)` (13px) on a `base(1)` line, `white-space: nowrap`, `flex-shrink: 0`, and ends `calc(base(0.8) - var(--controls-gap))` before the wrapper's own gap so the first control sits exactly 16px after it. At `mid-break` it takes the mobile bar's slack (`flex: 1 1 auto`, ellipsized, `--gutter-h` at its start) so the controls and the ⋯ keep their edge.

`&__content`: `overflow: hidden` → `overflow: clip` with `overflow-clip-margin: base(1.6)` (32px — the tooltip's 31px rise from an anchor at the box's top, rounded up) and an explicit `min-width: 0` (`clip` makes no scroll container, so the flex item's automatic minimum is no longer zeroed for free). A runaway row is still cut horizontally; a tooltip hung above the title, or a framed title's few px of inset in the gutter, now paints. The mobile `overflow: auto` on the content box is untouched (that band scrolls).

**Consumers.** varig's `document-identity.client.tsx` (its header row: name, then facts; the save time at the right) and its `PublishFieldError` on the title. Copy is untouched — `general:saving` / `version:lastSavedAgo` — shortening it is a separate copy decision.

---

### 88. `payload.validate()` — `operation: 'create'` with no id

**Files:** `packages/payload/src/collections/operations/validate.ts`, `packages/payload/src/collections/operations/local/validate.ts`, `packages/payload/src/index.ts`

The dry-run validator from the second `#46` loaded the original document by id before it validated anything, whatever `operation` said. So it could only ever answer questions about a document that already exists: a CREATE form had nothing to be pre-flighted against, and its Save fell through to Payload's native submit — a 400 whose `ValidationError` carries BOTH the field list (which Payload puts into form state, the pill and the frame on the field) and its own summary sentence (which Payload raises as a toast through `FieldErrorsToast`). One refusal, said twice, once in a corner beside the field it has just framed.

Fix, in three parts:

1. **`id` is optional**, and the read is keyed on the OPERATION, not on the id: `operation: 'create'` reads nothing (`originalDoc = {}`, exactly what the real `create` operation hands `beforeChange` when nothing is duplicated-from), `operation: 'update'` reads as before. An update with no id is now an explicit `APIError` rather than a crash inside `findByID`.
2. **A create runs the FIELD-level `beforeValidate` step first** — the step the real create operation runs immediately before `beforeChange`, whose documented job includes "compute default values for undefined fields". Without it every required field with a `defaultValue` that the caller did not spell out reads as missing, so a create pre-flight would refuse forms the real create accepts. The UPDATE path is deliberately left byte-identical to `#46`: there the original document already carries every stored value, so defaults are moot, and a shipped pre-flight (the publish cascade) keeps its exact behavior.
3. `data` is no longer merged onto an original doc on the create path — the submitted data IS the document.

**Still out of scope, by design, and it matters more on a create.** `validate()` runs field-level validation only; COLLECTION-level `beforeValidate` / `beforeChange` hooks are skipped because they may have side effects unsafe in a dry run. On an update that is invisible (the stored doc already holds whatever those hooks wrote). On a create, any required field that a collection hook fills — rather than the form — will read as missing. Callers supply those themselves; the varig consumer supplies `store`, the one required field its permission hook writes.

```ts
await payload.validate({
  collection: 'curations',
  data: formData, // no id
  operation: 'create',
  overrideAccess: false,
  user,
})
```

**Consumer.** varig's `preflightSave` (`src/lib/admin/save-preflight.actions.js`) and the Save button in front of it (`src/components/admin/save-with-preflight.client.jsx`), on the document views with no drafts (Media, Collections). Its create form now asks the same authority a stored document asks, for every rule. It deletes a second spelling: until this change the button read "the name is empty" out of form state in the browser and refused there, so "a collection's name is required" was written in two places, one of which could never learn a rule the schema added later.

---

### 89. Text and Textarea forward `maxLength` to the native input

**Files:** `packages/ui/src/fields/Text/index.tsx`, `packages/ui/src/fields/Text/Input.tsx`, `packages/ui/src/fields/Text/types.ts`, `packages/ui/src/fields/Textarea/index.tsx`, `packages/ui/src/fields/Textarea/Input.tsx`, `packages/ui/src/fields/Textarea/types.ts`

A field config's `maxLength` reached exactly one place: the `memoizedValidate` closure, which hands it to the validator that REFUSES an over-long value after the merchant has typed it, tabbed away and submitted. The `<input>` and `<textarea>` themselves were rendered without the attribute, so the box happily accepted the 201st character of a 200-character field and the merchant learned the cap from an error.

`maxLength` now rides from the field component into `TextInput` / `TextareaInput` as a prop and onto the native element, so the browser stops accepting characters at the cap: an impossible state is made impossible rather than refused. Paste is truncated at the cap by the same attribute. The validator is untouched — it remains the authority for an API write, a hostile client, or a value that was already over the cap when the document was stored.

Placed BEFORE the `{...(htmlAttributes ?? {})}` spread on the text input, so an app that passes its own `maxLength` through `htmlAttributes` still wins.

**Not covered, and why.**

- **`hasMany` text** renders react-select, not an input; a cap on each created option is a different feature.
- **Email** has no `maxLength` in its field config at all (`EmailField` omits it, unlike `TextField` / `TextareaField` / `CodeField`), so there is nothing to forward.
- **Code** carries `maxLength` in its config but renders a Monaco editor, which has no such attribute; capping it means a change listener, which is a behavior change rather than a forwarding.
- **A field with a custom `validate` and no declared `maxLength` key** is out of reach: the cap lives inside the validator, and nothing in the config says what it is. Consuming apps that put their length wall in a custom `validate` (to control the sentence) should ALSO declare `maxLength` — the custom validate still suppresses Payload's own length validator, so the sentence does not change, but the input gets its cap.

**Consumer.** varig, whose schema comment at `src/lib/admin/collections.ts` → _THE LENGTH WALL, IN THE HOUSE SENTENCE_ named this fork change as the open half of its own rule.

---

### 90. Tab error counter: one fault, counted once

**Files:** `packages/ui/src/forms/WatchChildErrors/index.tsx`, `packages/ui/src/forms/WatchChildErrors/countChildErrors.ts` (new), `packages/ui/src/forms/WatchChildErrors/countChildErrors.spec.ts` (new)

The badge on a tab (and on a collapsible, and the bulk-upload error count) counted every invalid key in form state whose path matched the subtree. Server-built form state marks a CONTAINER invalid beside the leaf that is actually at fault — one subtitle track with no name flags both `subtitles.0.name` and `subtitles` — so a single missing value read as **2**. The merchant opens the tab, finds one framed field, and is told there is another one somewhere.

The count now takes only the DEEPEST invalid key of each chain: an invalid key that has an invalid descendant (`<key>.` prefix, checked against every invalid key in form state, not only the matching ones) is the same fault said twice and is skipped. Everything else about the matching is unchanged.

A genuinely container-level error is NOT hidden: `minRows` on an array whose rows are all valid, or a group whose own `validate` failed, has no invalid descendant and still counts 1. The one lossy case is a container error AND a leaf error at the same time, which reads 1 instead of 2 — the badge still says the tab is in error, which is what it is for, and the alternative (counting the parent) mis-states every single-leaf fault, which is the common one.

The counting itself moved out of the effect into a pure `countChildErrors({ formState, parentPath, segmentsToMatch })`, so it has a spec (9 cases: one fault once, two leaves in one row, one leaf per faulty row, `minRows` alone still 1, a plain sibling beside an array fault, all-valid, out-of-subtree, a tab inside an array row, and a name-prefix sibling that must not be read as a descendant). Four of the nine are red against the old body. `WatchChildErrors` is otherwise unchanged — same props, same throttle, same `hasSubmitted` gate.

**Consumer.** varig's Files document, whose Playback tab read 2 for one nameless subtitle track.

---

### 91. Read-only viewers see the document actions inert, not hidden

**Files:** `packages/ui/src/elements/DocumentControls/index.tsx`, `packages/ui/src/elements/DocumentControls/index.scss`, `packages/ui/src/elements/DocumentControls/getDotMenuState.ts` (new), `packages/ui/src/elements/DocumentControls/getDotMenuState.spec.ts` (new), `packages/ui/src/elements/PublishButton/index.tsx`, `packages/next/src/views/Document/renderDocumentSlots.tsx`

**Why.** For a viewer without update permission Payload removed the document header's actions outright: the Save / Save Draft / Publish cluster was wrapped in `hasSavePermission &&`, `PublishButton` returned `null` without publish permission, and the ⋯ menu rendered only when the viewer could create or delete. The header of a read-only document therefore read as a document with no actions at all. The consuming app's rule is "disable, don't hide" (varig Axiom 11): an affordance stays visible and becomes inert.

**Render.** Four places, one rule:

1. **DocumentControls save cluster** — the gate is `!isTrashed` alone. The Edit view already disables the `Form` for a viewer without save permission (`views/Edit` → `disabled={… || !hasSavePermission …}`), and every stock button (and any app button built on `FormSubmit`) is disabled while the form is, so the cluster renders visible and inert. The `Autosave` status stays gated on save permission (it performs the autosave).
2. **`PublishButton`** — the early `return null` without publish permission is gone. `canPublish` already requires the permission, and so do the schedule / per-locale submenu, so the button renders disabled.
3. **`renderDocumentSlots`** — the custom `PublishButton` / `UnpublishButton` / `SaveDraftButton` / `SaveButton` slots were only rendered when `hasSavePermission`. They now always render, so a read-only viewer sees the APP's button (inert), not the stock fallback that (1) would otherwise show in its place.
4. **⋯ menu** — the visibility test moved into a pure `getDotMenuState(...) → { show, inert }`. `show` keeps every stock placement rule (not `disableActions`, never in a create drawer #45, a saved collection doc or a global with drafts/localization) and adds "…or the viewer has no update permission". `inert` = shown but nothing in it is actionable (collection: no create and no delete; global: no update). An inert menu renders the stock `Popup` with `disabled` (a disabled trigger button that cannot open) and the modifier `doc-controls__popup--inert` (dots dimmed to `--theme-elevation-400`, `cursor: not-allowed`, no hover answer). A viewer with no update permission but with create (Duplicate) or delete keeps a live menu. A viewer with update but neither create nor delete still gets no menu, as stock. Spec: 11 cases.

**App-supplied menu (#84).** `admin.components.edit.DocumentMenu` renders under the same `show` condition, so it now MOUNTS for a read-only viewer too. It is a pre-rendered node and receives no `inert` signal: the app owns rendering its own trigger inert (it has `useDocumentInfo().hasSavePermission` / `docPermissions`).

**App-supplied buttons.** An app's custom Publish/Save that itself returns `null` without permission (the pattern the stock button used) keeps hiding — the app has to drop that early return to follow suit.

**Not changed.** A document locked by another user (`readOnlyForIncomingUser`) keeps the stock treatment (Take Over button, no ⋯ menu); the trashed view is untouched.

---

### 92. Read-only text inputs use `readonly`, not `disabled`

**Files:** `packages/ui/src/fields/Text/Input.tsx`, `packages/ui/src/fields/Textarea/Input.tsx`, `packages/ui/src/fields/Email/index.tsx`, `packages/ui/src/fields/Number/index.tsx`, `packages/ui/src/fields/Point/index.tsx`, `packages/ui/src/elements/DatePicker/DatePicker.tsx`, `packages/ui/src/elements/DatePicker/index.scss`, `packages/ui/src/scss/vars.scss`

**Why.** Payload rendered a read-only Text / Textarea / Email / Number / Point / Date value as a `disabled` control. A disabled control cannot be focused and its text cannot be selected, so a viewer without update permission could read an email address, an ID or a URL but not copy it, and the greyed text (`--theme-elevation-400`) read as "switched off" rather than "not yours to edit".

**Render.** The native `<input>` / `<textarea>` now takes `readOnly={…}` where it took `disabled={…}` (the same expression — `readOnly`, or `readOnly || disabled` where the field already folded in the form's `disabled`). The date picker passes `readOnly` to react-datepicker instead of `disabled` (react-datepicker keeps the calendar closed for either) and its ✕ clear button is `disabled` when read-only (it used to stay clickable) and dimmed (`opacity: 0.4`, default cursor). The value is focusable, selectable and copyable; it cannot be typed into, and the Number field's arrows/wheel do nothing (`readonly` blocks them natively).

**Style** (the grey fill is REVISED by #96 — read-only text inputs are now white). A new `readOnlyText` mixin, applied by `formInput` to `&[readonly]`: the same fill as the existing `readOnly` mixin (`--theme-elevation-100`, so it still reads as not-editable beside editable siblings) but the value keeps its full text colour (`--theme-elevation-800`), no caret (`caret-color: transparent`), no hover answer, and the stock keyboard-focus border stays (focusing to select is a real use). Every `formInput` consumer picks it up for `[readonly]` — including the Password field, which already rendered `readOnly` when the form is disabled.

**Not changed.** `hasMany` Text/Number (react-select), Select, Checkbox, Radio, Relationship and Upload stay `disabled` (none of them holds selectable text); Password's own input stays `disabled` when read-only (a password is not meant to be copied); Code/JSON (Monaco) already used `readOnly`. No spec: the fork's unit project is node-only with no DOM renderer; the change is one attribute per input.

---

### 93. No icon on error toasts

**Files:** `packages/ui/src/providers/ToastContainer/index.tsx`, `packages/ui/src/scss/toasts.scss`

**Why.** The admin Toaster painted a red circle-✕ beside every error toast. The error level is already said by the toast's red surface and its sentence; the glyph read as a second, louder "no". The consuming app's toast rule (R2): no icon on errors.

**Render (as shipped in v3.85.0.42 — DID NOT TAKE EFFECT, fixed by #95).** The `error` entry is removed from the Toaster's `icons` map. Sonner falls back to its OWN default glyph for any level missing from the map (`icon || icons[type] || getAsset(type)`), so the icon slot is also hidden for the error level in CSS: `.payload-toast-item.toast-error .toast-icon { display: none }`. Info, success and warning keep their icons. The `Error` icon component is still exported (`ErrorIcon`) for anything else that uses it.

**What went wrong.** The CSS hide never applied, so error toasts showed sonner's default ✕ instead of Payload's. Payload compiles its admin stylesheet inside `@layer payload-default`; sonner injects `styles.css` at runtime UNLAYERED. An unlayered normal declaration beats a layered one regardless of specificity, so sonner's `:where([data-sonner-toast]) :where([data-icon]) { display: flex }` won over the fork's `.toast-error .toast-icon { display: none }` — specificity never came into it. Removing the map entry only swapped Payload's glyph for sonner's. See #95.

---

### 94. Localized save-failure toasts

**Files:** `packages/ui/src/forms/Form/index.tsx`, `packages/ui/src/forms/Form/submitFailureMessage.ts` (new), `packages/ui/src/forms/Form/submitFailureMessage.spec.ts` (new), `packages/translations/src/clientKeys.ts`, `packages/translations/src/languages/*.ts` (all 44)

**Why.** A save that failed painted the transport's raw English: a dropped connection showed the browser's `TypeError` message ("Failed to fetch" / "NetworkError when attempting to fetch resource." / "Load failed"), and a server fault showed whatever the 500 carried — `statusText` ("Internal Server Error"), Payload's "Something went wrong.", or in debug a raw exception message.

**Keys.** `error:couldNotReachServer` — en "Couldn't reach the server. Check your connection and try again." / pt "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente." — and `error:couldNotSave` — en "Couldn't save. Please try again." / pt "Não foi possível salvar. Tente novamente." Both are client keys. The other 42 languages carry the English sentence (the translation objects are typed complete; translate on demand).

**Rule** (pure helpers, spec'd — 15 cases):

- **The submit threw** (`thrownSubmitFailureMessage`): no response had come back AND the throw is the network's (`isNetworkError`: an `AbortError`, or a `TypeError` whose message is one of the browsers' fetch sentences — a `TypeError` from a bug is not) → `couldNotReachServer`; anything else → `couldNotSave`. Never `err.message`.
- **A failure response** (`responseSubmitFailureMessage`): status ≥ 500 → `couldNotSave`, whatever the body said; a 4xx that carries its own sentence (`json.message`, or a non-field entry of `json.errors`) keeps it — an `APIError` an app threw on purpose, a 403's "not allowed"; a response with no sentence → `couldNotSave` instead of `statusText` (the hard-coded 413 message in `errorMessages.ts` still wins where it applied).
- **A 5xx with a `json.errors` array**: field-path errors are still dispatched into form state; the non-field entries become ONE `couldNotSave` toast instead of one raw toast each.
- **Validation errors** (4xx with `json.errors`) are untouched: `ADD_SERVER_ERRORS` for the fields, `FieldErrorsToast` for the summary.

A `handleResponse` prop still owns its own toasts.

---

### 95. Error toasts really have no icon (fixes #93)

**Files:** `packages/ui/src/providers/ToastContainer/index.tsx`, `packages/ui/src/scss/toasts.scss`

**Why.** #93 did not take effect (see its _What went wrong_): the layered `display: none` lost to sonner's unlayered `display: flex`, and the missing `icons.error` made sonner paint its own default ✕.

**Render.** Three layers of defence:

1. **No glyph.** The Toaster's `icons.error` is an empty `<React.Fragment />`. Sonner's resolution is `toast.icon || icons[type] || defaultGlyph(type)`; an element is truthy, so sonner takes it and renders nothing — no fallback to its default. (`null` / `undefined` would fall through to the default, which is the #93 bug.)
2. **No slot.** Sonner always renders the `[data-icon]` wrapper for a typed toast, whatever the map holds, so the wrapper is taken out of the flex row in CSS with `!important`: `.payload-toast-item.toast-error .toast-icon { display: none !important }`. An `!important` declaration inside a layer beats every unlayered normal declaration, so it wins over sonner's rule. `display: none` removes the box, so the item's `gap: 1rem` leaves no hole.
3. **No empty box anywhere.** `.payload-toast-item .toast-icon:empty { display: none !important }` — any icon slot with nothing in it (any level, any app-supplied empty icon) takes no space.

A promise toast that settles into an error loses its icon the same way. A per-toast `icon` passed to `toast.error(..., { icon })` still renders nothing visible (the slot is hidden for the error level).

**Layer audit of the other fork CSS in #91/#92.** The same trap only bites where an UNLAYERED stylesheet targets the same element. #91's `.doc-controls__popup--inert .doc-controls__dots` and #92's date-picker ✕ (`&__clear-button:disabled`) and `readOnlyText` only compete with Payload's own `@layer payload-default` rules (react-datepicker's CSS is copied into the same layer in `DatePicker/library.scss`; sonner styles nothing but toasts), so specificity inside the layer decides and they apply as written — no `!important` needed. Verified against the compiled `@payloadcms/next/dist/prod/styles.css`.

---

### 96. Read-only text inputs render on the normal input surface (revises #92)

**Files:** `packages/ui/src/scss/vars.scss`, `packages/ui/src/fields/Textarea/index.scss`

**Why.** #92 kept the grey `readOnly` fill (`--theme-elevation-100`) on a read-only Text / Textarea / Email / Number / Point / Date input so it would read as not-editable beside editable siblings. The consuming app ruled the other way: a read-only value is WHITE — the same face as Payload's read-only select / relationship fields in the app and the app's own read-only controls.

**Style.** The `readOnlyText` mixin (applied by `formInput` to `&[readonly]`) now sets `background: var(--theme-input-bg)`, the full-strength value colour (`--theme-elevation-800`), the resting border (`--theme-elevation-150`) and the resting `shadow-sm` — the normal input at rest. Hover changes nothing (border and shadow pinned to the resting values). The caret stays `transparent`. The focus border (`--theme-elevation-400`) is restated inside the mixin for `:focus` / `:focus-visible`, because `&[readonly]` comes after `formInput`'s `&:focus` at the same specificity and would otherwise flatten it; nested, it is one class higher and also wins over the hover lock while focused. The value stays focusable and selectable (native `readonly`, #92).

**Textarea.** Upstream painted `.field-type.textarea.read-only .textarea-outer` with the grey `readOnly` mixin; with a white textarea on top the grey showed at its rounded corners. The rule is removed — the textarea carries the read-only face itself.

**Layer.** All of this lives in `@layer payload-default` and competes only with Payload's own layered rules (no unlayered stylesheet targets these inputs), so no `!important` is needed; confirmed in the compiled `styles.css`.

**Not changed.** `disabled` controls keep the grey `readOnly` mixin (react-select, checkbox, radio, code, Password's own input). The Password field's `[readonly]` state (form disabled) picks up the white face too, as `formInput` consumer.

---

### 97. A server path error with no field on screen toasts its own message

**Files:** `packages/ui/src/forms/Form/index.tsx`, `packages/ui/src/forms/Form/offScreenFieldErrors.ts` (new), `packages/ui/src/forms/Form/offScreenFieldErrors.spec.ts` (new), `packages/ui/src/elements/Toasts/fieldErrors.tsx`

**Why.** A `ValidationError`'s message is "The following field is invalid: <label or path>". For a field on screen that works — ADD_SERVER_ERRORS frames it and the toast names it. For a path the form does not render (a hook-validated virtual path, a field not in the form), nothing frames and the toast reads "The following field is invalid: items.0.offer" — a raw path the viewer cannot act on. Each path error also carries its own `message`, which an app writes as a localized sentence.

**Rule** (pure helper `offScreenErrorMessages`, spec'd — 11 cases). For each 4xx error entry that carries `data.errors`: a path is ON SCREEN when the form state (captured before ADD_SERVER_ERRORS, which creates a state for every path) holds a field for it whose `passesCondition` is not `false`. The messages of the OFF-screen path errors — trimmed, de-duplicated, in server order — replace the stock toast: one message renders plainly, several as a list (the stock multi-error shape). When every path is on screen, or the off-screen entries carry no message, the stock `FieldErrorsToast` stays. When on- and off-screen errors mix, the toast carries the off-screen messages and the on-screen fields frame themselves as before.

**Not changed.** ADD_SERVER_ERRORS (the per-field frame) is untouched; 5xx handling (#94) is untouched; `BulkUpload/FormsManager` keeps the stock toast.

---

### 98. A hidden field is off screen unless a component claims its path (revises #97, #90)

**Files:** `packages/ui/src/forms/useClaimFieldPath/index.tsx` (new), `packages/ui/src/forms/useClaimFieldPath/claimRegistry.ts` (new), `packages/ui/src/forms/useClaimFieldPath/claimRegistry.spec.ts` (new), `packages/ui/src/forms/Form/index.tsx`, `packages/ui/src/forms/Form/offScreenFieldErrors.ts`, `packages/ui/src/forms/Form/offScreenFieldErrors.spec.ts`, `packages/ui/src/forms/WatchChildErrors/index.tsx`, `packages/ui/src/forms/WatchChildErrors/countChildErrors.ts`, `packages/ui/src/forms/WatchChildErrors/countChildErrors.spec.ts`, `packages/ui/src/forms/fieldSchemasToFormState/addFieldStatePromise.ts`, `packages/ui/src/exports/client/index.ts`, `packages/payload/src/admin/forms/Form.ts`, `packages/payload/src/fields/config/types.ts`, `packages/payload/src/fields/config/client.ts`

**Why.** An `admin.hidden` field renders no stock control. #97 counted a path as ON screen whenever the form held a field state for it that passed its condition, so a server `ValidationError` on a hidden field toasted the stock "The following field is invalid: checkpointPolicy" (a raw path), and #90's tab counter counted it, so the tab showed a badge pointing at nothing. But "hidden = never counts" is wrong too: a custom component can render a hidden field's error itself (varig's curriculum Sell sentence binds the hidden `checkpointPolicy` with `useField` and paints the frame and the pill).

**Rule.** A hidden field is OFF screen unless a mounted component CLAIMS its path.

- **Form state knows a field is hidden.** `addFieldStatePromise` stamps `hidden: true` on the state of a data field with `admin.hidden` (or `hidden`), only when true, as it does for `passesCondition: false`. `mergeServerFormState`'s shallow spread carries it.
- **`useClaimFieldPath(path)`** (new, exported from `@payloadcms/ui`, with `useClaimedFieldPaths()`). The component that shows the field's error calls it; the path is registered in the nearest `Form` for as long as the component is mounted. Claims are ref-counted per path, and the release is idempotent. A falsy path holds no claim. `useField` is unchanged. The registry is a pure `createClaimRegistry` (spec'd) held in `useState` by `Form`, which provides it through two contexts: a stable registry context, and a reactive `ReadonlySet` of the claimed paths that `WatchChildErrors` reads.
- **The toast (#97).** `isFieldOnScreen(fields, path, claimedPaths)`: a hidden field is on screen only if claimed. So an unclaimed hidden path toasts its own message. A claimed one gets no toast entry and its component frames it. Because the stock sentence would name a claimed path by its raw path, an error entry whose paths are all on screen but include a claimed hidden one toasts the stock `error:correctInvalidFields` ("Please correct invalid fields.", the same toast client-side validation uses) instead of `FieldErrorsToast` (new helper `claimedErrorPaths`). Mixed with off-screen paths, the off-screen messages toast as in #97.
- **The badge (#90).** `countChildErrors` skips an invalid HIDDEN key unless it is claimed (`claimedPaths`) or statically claimed (`claimedByComponent: true`, below). An unclaimed hidden-field error counts nowhere: it is toasted. A hidden leaf still makes its container a same-fault duplicate, so an unclaimed hidden leaf does not come back as its group's error. The badge goes to the tab (or collapsible) the field lives in by schema: the claim says the error is shown, and the schema says where.

**The static fallback: `admin.claimedByComponent`.** The registry lives in the form, and the Tabs field mounts only the ACTIVE tab, so a merchant on another tab has no claim mounted when the server refuses the save. The field can therefore declare the claim statically: `admin.claimedByComponent: true | ({ blockData, data, siblingData }) => boolean`. It is evaluated server-side at form-state build time and stamped onto form state as `claimedByComponent` (explicitly `true`/`false` whenever it is configured, so per-document flips merge, the #75 `disableFormData` pattern). It is a server-only admin property, never sent to the client config. The function form scopes the claim to the documents where the component actually renders. A statically claimed error:

- **badges its tab** even while the component is unmounted;
- **still toasts its own message** while unmounted (nothing on screen shows it). Once the component mounts and calls the hook, the live claim takes over and the error is on screen.

We chose a static prop over "claims persist after unmount" because a sticky claim fails for a tab that was never opened in this session, and the doc may open on another tab. The function form, rather than a bare boolean, keeps the badge off documents where the component does not render (varig: a non-curriculum product refused on `checkpointPolicy` by the rules wall).

**Spec'd.** `claimRegistry.spec.ts` (5 cases), `offScreenFieldErrors.spec.ts` (+8: an unclaimed hidden field is off screen; claimed is on; a static claim alone is not on screen; a claim does not beat a false condition; a claim on a visible field changes nothing; an unclaimed hidden error toasts its sentence; a claimed one gets no entry and is reported claimed; `claimedErrorPaths` filtering), `countChildErrors.spec.ts` (+9: unclaimed counts nowhere; mounted claim counts; static claim counts with nothing mounted; a static claim `false` for this document does not; a claim on another path does not; a visible sibling still counts; an unclaimed hidden leaf does not resurface as its group; a claimed hidden leaf in a group counts once; a valid hidden field never counts).

**Not changed.** `useField`, ADD_SERVER_ERRORS, 5xx handling (#94), and `BulkUpload/FormsManager` (stock toast). Fields that are not hidden behave exactly as in #97/#90, including condition-hidden ones. A server error at a path with NO field state at all is still off screen for the toast and, as before, still counted by a matching container segment.

**Consumer (varig).** `src/components/admin/product-sell-curriculum.client.tsx`: `useClaimFieldPath('checkpointPolicy')` beside its `useField({ path: 'checkpointPolicy' })`. `src/lib/admin/collections.ts`, the `checkpointPolicy` field: `admin: { hidden: true, claimedByComponent: ({ data }) => data?.type === 'curriculum' }`.

---

### 99. Every server error on screen toasts "Please correct invalid fields." (revises #97, #98)

**Files:** `packages/ui/src/forms/Form/index.tsx`, `packages/ui/src/forms/Form/offScreenFieldErrors.ts`, `packages/ui/src/forms/Form/offScreenFieldErrors.spec.ts`

**Why.** When a server refusal's path errors all land on fields that are on screen, each field already frames itself and shows its message in its pill. The stock `FieldErrorsToast` ("The following field is invalid: …") repeats that, and when an app hook throws `ValidationError` without a `label` it names the field by its raw path. #98 already swapped in `error:correctInvalidFields` for the case where a claimed hidden field was involved; #99 makes that the rule for every all-on-screen entry.

**Rule** (pure helper `serverErrorToast`, spec'd — replaces #98's `claimedErrorPaths`). Per 4xx error entry, with "on screen" as in `isFieldOnScreen` (a condition-false or unclaimed hidden field is off screen, a claimed hidden field is on screen, #98):

- some path errors off screen and they carry a message → those messages (`OffScreenErrorsToast`, #97), whether or not on-screen ones are mixed in;
- the entry carries at least one path error and every path is on screen → `t('error:correctInvalidFields')` ("Please correct invalid fields.", the same toast client-side validation and #98's claimed case use; new helper `allErrorPathsOnScreen`);
- otherwise (no path errors at all, or off-screen paths with no message of their own) → the stock `FieldErrorsToast`.

**Spec'd.** `offScreenFieldErrors.spec.ts`: the #98 claimed case now asserts `allErrorPathsOnScreen`; new `serverErrorToast (#99)` block (8 cases: all visible → correctInvalidFields; an unlabelled raw-path sentence → correctInvalidFields; a claimed hidden path counts on screen; an unclaimed hidden path toasts its message; mixed → off-screen messages only; all off screen → their messages; message-less off-screen paths → stock, including when mixed with an on-screen one; no path errors → stock).

**Not changed.** ADD_SERVER_ERRORS (the per-field frame), 5xx handling (#94), the claim registry and the tab badge (#98/#90). `BulkUpload/FormsManager` keeps the stock `FieldErrorsToast`: it has its own submit loop and never went through the #97/#98 decision, so it does not share this code path.

---

### 100. A claim can cover a subtree, and a claimed path is on screen with no form state (revises #98, #99, #90)

**Files:** `packages/ui/src/forms/useClaimFieldPath/claimRegistry.ts`, `packages/ui/src/forms/useClaimFieldPath/claimRegistry.spec.ts`, `packages/ui/src/forms/useClaimFieldPath/index.tsx`, `packages/ui/src/forms/Form/index.tsx`, `packages/ui/src/forms/Form/offScreenFieldErrors.ts`, `packages/ui/src/forms/Form/offScreenFieldErrors.spec.ts`, `packages/ui/src/forms/WatchChildErrors/index.tsx`, `packages/ui/src/forms/WatchChildErrors/countChildErrors.ts`, `packages/ui/src/forms/WatchChildErrors/countChildErrors.spec.ts`, `packages/ui/src/forms/fieldSchemasToFormState/addFieldStatePromise.ts`, `packages/ui/src/exports/client/index.ts`, `packages/payload/src/admin/forms/Form.ts`, `packages/payload/src/fields/config/types.ts`

**Why.** varig's product hooks refuse curriculum rows at paths keyed by ROW ID (`curriculumItems.<rowId>.source`). Payload's form state keys rows by index, and the curriculum is a form-omitted (`disableFormData`, #75) hidden blocks field that holds no per-row state at all. So a claim on `curriculumItems` (#98) covered only that exact path: #99's `serverErrorToast` counted every row path as off screen and toasted the sentence instead of "Please correct invalid fields.", and the tab badge counted nothing (the field was dropped as a same-fault duplicate of rows that matched no segment).

**Rule.**

- **Subtree claims, opt-in.** `useClaimFieldPath(path, { subtree: true })` claims `path` AND every path under it (`path.<anything>`, never a name-prefix sibling). Exact stays the default: a claim says "this component shows THIS path's error", and existing claims (varig's stage claims `description`, `externalAccess.url`, …) would otherwise silently swallow the toast for descendants their component never shows. The registry ref-counts exact and subtree claims on one path separately; `getClaimedPaths()` / `useClaimedFieldPaths()` hold every claimed path, the new `getClaimedSubtrees()` / `useClaimedFieldSubtrees()` the subtree ones. Pure `coveringSubtreeClaim(path, subtrees)` finds the covering claim.
- **The static form.** `admin.claimedByComponent: { subtree: true, when? }` (`when` is the #98 boolean / document function, default `true`). Stamped as `claimedByComponent` (the evaluated `when`) plus the new `claimedSubtree`, both explicit booleans whenever the option is configured. Still server-only, still hidden fields only.
- **The toast.** `isFieldOnScreen(fields, path, claimedPaths, claimedSubtrees)`: a path claimed exactly, or covered by a subtree claim, is ON SCREEN even when the form holds no state for it (the claiming component shows it). A claim still does not beat a false condition: the path's own, or, for a subtree claim, the claimed field's. An UNCLAIMED path is decided exactly as in #97/#98 (no state → off screen; hidden → off screen). Static claims still never put anything on screen. So row-id errors under a mounted subtree claim toast "Please correct invalid fields." (#99); mixed with a truly off-screen path, that path's message toasts (#97).
- **The badge.** `countChildErrors` counts a key a subtree claim covers (live, or static on the key or an ancestor's state) toward the tab that owns the claimed field, hidden or not. To get there, a key UNDER a bare segment (a field with no sub-schema, i.e. a blocks field: `blocks.<row>.<leaf>`) now matches that segment. That also fixes a #90 gap for plain VISIBLE blocks fields: a server row fault flagged the blocks field and its leaf, #90 dropped the field as a duplicate, and the leaf matched no segment, so the tab badged 0; it now badges 1. Under a HIDDEN bare field such a key counts only when a subtree claim covers it, the #98 rule for hidden fields, so unclaimed it still counts nowhere. An exact claim (live or static) on the field counts only the field's own fault.

**Spec'd.** `claimRegistry.spec.ts` (+5: a subtree claim is in both sets, an exact one only in paths; exact and subtree counted separately; a notification when only the subtree set changes; `coveringSubtreeClaim` finds self / nearest ancestor; no name-prefix, parent, or empty match). `offScreenFieldErrors.spec.ts` (+9: unclaimed row path off screen; an exact claim does not cover rows; a subtree claim covers field, row and leaf; no name-prefix sibling; a claimed no-state path is on screen; a subtree claim does not beat the claimed field's false condition; row-id errors under a subtree claim → correctInvalidFields; the same with only an exact claim → the sentence; an off-screen path beside covered rows → its own message). `countChildErrors.spec.ts` (+9: unclaimed rows under a hidden blocks field count nowhere; an exact claim does not count rows; a live subtree claim counts each row; a static subtree claim counts with nothing mounted; a static subtree claim false for this document does not; a static exact claim counts the field fault only; a subtree claim counts the field's own fault once; no name-prefix sibling; a visible blocks row fault counts once, not zero). Every #97/#98/#99 case passes unchanged (72 cases across the three files).

**Not changed.** Exact claims and unclaimed paths toast as in #97–#99; ADD_SERVER_ERRORS, 5xx handling (#94) and `BulkUpload/FormsManager`. Known gap left as is: a path WITH form state under an unclaimed hidden group/array (not a blocks field) still counts as on screen for the toast, as before #100.

**Consumer (varig).** `src/app/(block-lab)/lab/surfaces/curriculum-studio.client.tsx`: `useClaimFieldPath(outlineShown ? 'curriculumItems' : null, { subtree: true })`. `src/lib/admin/collections.ts`, the `curriculumItems` field: `claimedByComponent: { subtree: true, when: ({ data }) => data?.type === 'curriculum' }`.

---

### 101. A document drawer with unsaved edits asks before Esc or a backdrop click closes it

**File:** `packages/ui/src/elements/DocumentDrawer/DrawerHeader/index.tsx`

**Why.** The document drawer's ✕ already asked (`handleOnClose` → the leave-without-saving confirm when the form is modified), but it was the only guarded exit. Esc reached faceless-ui's `document` keydown listener (`CLOSE_LATEST_MODAL`, unconditional), and a click on the dimmed backdrop hit `Drawer`'s full-bleed `.drawer__close` button (`onClick={() => closeModal(slug)}`). Both closed a drawer holding unsaved edits without a word, and the edits were gone. varig hit it with its unsaved-changes bar on Files: the ✎ on an attached file opens the Files document in a drawer, and the bar promises the edits are held until Save or Discard.

**Rule.** `DocumentDrawerHeader` (it sits inside the drawer's Form, so it knows `useFormModified`) finds its `.drawer` element from a ref on its Gutter and attaches two native listeners while mounted:

- **Esc**: a bubble `keydown` listener on the drawer element, which runs before faceless-ui's listener on `document`. While the form is modified it stops propagation, so the drawer stays open, and opens the same leave-without-saving confirm the ✕ opens. An Esc something inside already consumed (`defaultPrevented`, e.g. a select closing its menu) is still kept from faceless-ui but asks nothing. An overlay above the drawer (a Radix dialog portaled into it, the leave confirm itself) stops Esc in its own capture listener, so it never arrives here.
- **Backdrop**: a capture `click` listener on `:scope > .drawer__close`, which runs before React's delegated `onClick`, so the close never dispatches; it opens the confirm instead.

A pristine form changes nothing: both paths close exactly as before. The modified flag is read through a ref so the listeners attach once per drawer.

**Not changed.** `Drawer` itself, faceless-ui, the ✕ path, and plain (non-document) drawers, which have no form to guard. `closeOnBlur` stays `false`.

**Consumer (varig).** `src/components/admin/save-with-preflight.client.jsx` (the unsaved-changes bar) in the Files drawer opened from `src/components/admin/upload-field.jsx`.

_Re-homed by #111 for app-rendered drawers: there the frame's exits go through `requestClose` and the guard `DocumentDrawerHeader` registers; these listeners still guard the stock drawer._

---

### 102. A tab can carry an icon, drawn by an app-registered renderer

**Files:** `packages/payload/src/fields/config/types.ts` (`TabBase.icon`), `packages/ui/src/providers/TabIconRenderer/index.tsx` (new), `packages/ui/src/exports/client/index.ts`, `packages/ui/src/fields/Tabs/Tab/index.tsx`, `packages/ui/src/fields/Tabs/Tab/index.scss`

**Why.** varig wanted a sparkle before the Settings document's **AI** tab label. A tab's label is text only (`getTranslation(tab.label)`), and a React node cannot ride the tab config, which crosses the client-config boundary as data.

**Rule.**

- **`icon?: string` on a tab** (beside #78's `slug`). A plain name, so `createClientField` copies it through the tab loop's default branch untouched and `ClientTab` picks it up from `NamedTab` / `UnnamedTab`.
- **The app draws it.** `TabIconRendererProvider` / `useTabIconRenderer` (exported from `@payloadcms/ui/client`), the same shape as #82's `ConfirmRendererProvider`: the app registers `(icon: string) => ReactNode | undefined` in `admin.components.providers`. `TabComponent` renders the returned node in a `.tabs-field__tab-button__icon` span before the label.
- **The glyph rides the label.** The span is centred on the label's line, sits 6px before the word (the button's 10px `gap` pulled in), and inherits the button's opacity, so it dims and brightens with the tab.
- **Nothing registered, nothing drawn.** No `icon`, no renderer, or a renderer that returns `undefined` for the name: the tab renders exactly as before.

**Not changed.** Tab labels, descriptions, `slug` / `?tab=` (#78), error pills, drawer `hideTabs`.

**Consumer (varig).** `src/components/admin/tab-icon-renderer-provider.client.tsx` (lucide names → icons), registered in `src/payload.config.ts` `admin.components.providers`; the storefronts collection's `ai` tab sets `icon: 'Sparkles'`.

---

### 103. A bare group spaces like an ordinary field (no top-level double margin)

**File:** `packages/ui/src/forms/RenderFields/index.scss`

**Why.** #66's `.group-field--bare { margin: 0 }` (specificity 0,1,0) lost to RenderFields' top-level rule `.render-fields:not(.render-fields--margins-small) > .field-type.group-field`, which gives groups `margin-top` / `margin-bottom: calc(var(--spacing-field) * 2)` (0,4,0). Every bare group sitting directly in a document or tab (not inside a row or another group, whose RenderFields are `margins="small"`) kept the 40px chrome spacing it was meant to shed. varig measured it on the storefront's Advanced tab: a house section eyebrow sat 40px above the bare `comments` group's first field instead of the normal 20px.

**Rule.** The top-level double-margin selector reads `&.group-field:not(.group-field--bare)`. A bare group falls back to the base `.render-fields > .field-type` spacing, like any field: `margin-top` 0 (from #66), `margin-bottom: var(--spacing-field)`, and 0 on `:last-of-type`. Plain `margin: 0` would have been wrong: fields space themselves with `margin-bottom`, so a bare group with none would glue the next field to it.

**Not changed.** Chrome groups (still double-margined at the top level), blocks / array / collapsible / rich text, #66's padding / border / horizontal margin zeroing.

**Consumer (varig).** Every `admin: { bare: true }` group (e.g. the storefront's `comments`, a curation's `rule`, the offer's installments / card groups).

---

### 104. A breadcrumb step can act: `StepNavItem.onClick`, and the document's own step through `setTitleStepOnClick`

**Files:** `packages/ui/src/elements/StepNav/types.ts`, `packages/ui/src/elements/StepNav/index.tsx`, `packages/ui/src/elements/StepNav/index.scss`, `packages/ui/src/providers/DocumentTitle/index.tsx`, `packages/ui/src/views/Edit/SetDocumentStepNav/index.tsx`

**Why.** varig ruled (2026-09-30) that while a product has no name, the header trail's last step ("Untitled Product", fork #73's title override) opens the document title's Name / Link popover. A step was `{ label, url }`: a link or a plain `<span className="step-nav__last">`, with no way to act. The first cut caught the click by delegation on `document`, matched `.step-nav .step-nav__last`, and patched `role` / `tabindex` / `aria-label` / cursor onto a span Payload re-renders at will. And even with an action on the item, an app had no seam to put one on the DOCUMENT view's trail short of rebuilding it: `SetDocumentStepNav` builds that trail itself and rewrites it on every title change.

**Rule.**

- **`StepNavItem.onClick?: () => void`.** A step with one renders as a `<button type="button">` wherever it sits, and `url` is ignored. The last step keeps its `step-nav__last` class and its normal weight; a mid-trail one is weight 600 like the links beside it. `.step-nav__action` strips the button chrome (no background, border, padding; font and colour inherited), draws the underline every clickable step wears on hover / focus-visible, and the home link's inset focus ring as a `::after` (the header clips an outline). The label sits in a `<span>`, so the step truncates like any other.
- **`useDocumentTitle().setTitleStepOnClick(fn | null)`** (read back as `titleStepOnClick`). `SetDocumentStepNav` passes it as `onClick` on the step it pushes for the document itself (the title while editing, `Create New` on create, a global's title), and lists it in its effect deps so setting or clearing it rebuilds the trail. The setter stores through an updater, so a function is kept, never called as a state updater. Callers pass a stable function (`useCallback`).
- **Why the document, not the step nav.** `StepNavProvider` is one per admin page; `DocumentTitleProvider` is one per document, a drawer's included. `SetDocumentStepNav` mounts only outside drawers, so a document opened in a drawer can set the handler freely and the page's trail never sees it, and an unmounted document takes its handler with its provider. A setter on the step nav context would have let the drawer's document hijack the page crumb. Same shape as #73's `setTitleOverride`, on the same provider.

**Not changed.** Steps without `onClick` (links, spans, `SetStepNav` / `setStepNav` callers), the trail's layout and truncation, #50's back/forward re-fire, #73's title layer. Nothing sets `titleStepOnClick` by default, so every document's trail is as before.

**Consumer (varig).** `src/components/admin/document-identity.client.tsx`: while the name is blank, the viewer may rename and is not read-only, `setTitleStepOnClick(openFromCrumb)`, which opens the Name / Link popover and scrolls it into view once laid out; cleared with `null` otherwise and on unmount.

### 105. The nav toggler can be replaced (`admin.components.navToggler`), and `useNavToggle()` opens / closes the nav as the user did it

**Files:** `packages/ui/src/elements/Nav/useNavToggle.ts` (new), `packages/ui/src/elements/Nav/NavToggler/index.tsx`, `packages/ui/src/exports/client/index.ts`, `packages/next/src/templates/Default/index.tsx`, `packages/payload/src/config/types.ts`, `packages/payload/src/bin/generateImportMap/iterateConfig.ts`

**Why.** varig moved the nav's close button INTO the nav, right of its logo (2026-10-01, the Shopify shape: one panel glyph to close it there, the same glyph to open it from the header when it is closed). Payload's toggler is rendered by the Default template in a sticky wrapper ABOVE the nav and cannot be swapped, so the open nav showed two buttons, Payload's sitting over the logo. Hiding it by CSS fails: the wrapper is a SIBLING of the element carrying `--nav-open`, not inside it. And an app's own button could only call `useNav().setNavOpen`, which flips the state but skips what the built-in toggler also does on desktop: save the open / closed choice as the `nav` preference, so a close made with it did not survive a reload.

**Rule.**

- **`useNavToggle()`** (exported from `@payloadcms/ui`) returns `(open?: boolean) => Promise<void>`: sets the nav state (toggles with no argument) and, above the large breakpoint, saves `PREFERENCE_KEYS.NAV` as `{ open }`, the exact handler `NavToggler` had inline. `NavToggler` now calls it, so the two cannot drift. `setNavOpen` stays the raw setter for code that opens / closes the nav for layout reasons and must NOT write the preference.
- **`admin.components.navToggler?: CustomComponent`** (typed in `config/types.ts`, registered in the import map). When set, the Default template renders it in place of `<NavToggler><NavHamburger /></NavToggler>`, inside the same sticky `template-default__nav-toggler-wrapper` / `-container`, with the template's `clientProps` / `serverProps`. Unset, the template is unchanged.

**Not changed.** The nav context, the preference shape, the mobile auto-close, the Nav slot, the toggler's own look when no custom one is configured.

**Consumer (varig).** `src/components/admin/navigation/nav-open-button.client.tsx` is the slot: the panel glyph button, drawn only while the nav is CLOSED (`useNavToggle()(true)`). The close button in the nav's brand row (`navigation/hamburger/index.tsx`) calls `useNavToggle()(false)`.

### 106. A closed nav can keep a column: `--nav-closed-width`

**Files:** `packages/next/src/templates/Default/Wrapper/index.scss`

**Why.** varig collapses its nav to an icon rail on desktop (2026-10-01, the Shopify shape) instead of hiding it. The Default template's grid gave a closed nav a hard `0` column (`grid-template-columns: 0 auto`, both above and below the 1440 breakpoint once hydrated), so a rail had nowhere to stand: the content would slide under it.

**Rule.** The closed column is `var(--nav-closed-width, 0px)` in both places. Unset, it is 0 and nothing changes. An app sets the variable (on `:root`, per breakpoint) to keep a narrow column for a closed nav; the open column stays `var(--nav-width)`, and the open / closed transition animates between the two as before. The pre-hydration `1fr auto` + `.nav { display: none }` is untouched.

**Not changed.** The nav state, the toggler, the overlay, the open width.

**Consumer (varig).** `src/components/admin/navigation/index.scss` sets `--nav-closed-width: 64px`, and `0px` at the small break (phones get no rail: closed is hidden, opened from the floating button); the nav draws the rail while closed (`navigation/nav-shell.client.tsx`).

### 107. A replaced toggler replaces the header's phone toggler too; the open nav's column can be set (`--nav-open-column`) (revises #105, #106)

**Files:** `packages/ui/src/elements/AppHeader/index.tsx`, `packages/next/src/templates/Default/index.tsx`, `packages/next/src/templates/Default/Wrapper/index.scss`

**Why.** #105 let an app replace the nav toggler above the nav, but Payload draws a SECOND toggler: `AppHeader`'s `app-header__mobile-nav-toggler`, shown only at the small break. With `navToggler` configured a phone still showed Payload's hamburger beside the breadcrumb (varig, 2026-10-01). And on a phone the open nav could only push the page aside at full width: Payload sets `--nav-width: 100vw` at the small break and the grid reserves that column, so a drawer floating over a dimmed page (the Shopify shape) had nowhere to go.

**Rule.**

- **`AppHeader` takes `hideMobileNavToggler?: boolean`**; when true it renders no mobile toggler. The Default template passes `Boolean(components?.navToggler)`, so a configured `navToggler` replaces BOTH of Payload's togglers. Unset, the header is unchanged.
- **The open column is `var(--nav-open-column, var(--nav-width))`** in both places #106 touched. Unset, it is `--nav-width` as before. An app sets it to `0px` (per breakpoint) for a nav that floats over the content.

**Not changed.** The toggler's behaviour (#105's `useNavToggle`), the closed column (#106), the nav state.

**Consumer (varig).** `src/components/admin/navigation/index.scss`: at the small break `--nav-open-column: 0px` and the open nav is a fixed drawer (`min(85vw, 320px)`) over a backdrop that closes it (`navigation/wrapper`).

### 108. The server render reserves the closed nav's column below the breakpoint (fixes #106)

**Files:** `packages/next/src/templates/Default/Wrapper/index.scss`

**Why.** #106 gave a closed nav a column (`--nav-closed-width`), but at 1440px and below it applied only under `.template-default--nav-hydrated`, a class the Wrapper adds once the client's `NavProvider` has run. Before that the grid was `1fr auto` with the nav `display: none`, so the server render and the first client paint reserved NO column: the content drew at the gutter (x≈56) and jumped right by the rail's width (x≈120) the moment the nav hydrated. varig's e2e frame-x cells had to wait for the hydrated class to measure anything (2026-10-01). Above 1440 there was never a jump, because that block has no hydration gate.

**Rule.** Below the breakpoint the client ALWAYS closes the nav on hydration (`NavProvider` sets `navOpen` false whenever a break matches), so the closed layout is known before the client runs. The grid is `var(--nav-closed-width, 0px) auto` from the first paint; pre-hydration the nav stays `display: none` (it would otherwise paint in its server-side open state) and `.template-default__wrap` is placed in column 2 explicitly, because a hidden nav takes no cell and auto placement would drop the content into the rail's column. Hydrated, the nav shows and auto placement resumes. Unset, the closed column is 0 and the content fills the row exactly as `1fr auto` did.

**Not changed.** The open column (#107), the above-breakpoint block, the nav state, the hydrated open rule.

**Consumer (varig).** No varig change: `--nav-closed-width: 64px` (`src/components/admin/navigation/index.scss`) now holds from the server render. The e2e skeleton cells measure without waiting for `.template-default--nav-hydrated`.

### 109. An aborted or failed form `reset` leaves the form untouched

**Files:** `packages/ui/src/forms/Form/index.tsx`

**Why.** `reset` calls `handleAbortRef(abortResetFormRef)`, so a second `reset` aborts the first one's `getFormState`. On abort (or any error) the client `getFormState` resolves `{ state: null }` (`providers/ServerFunctions/index.tsx`), and `reset` dispatched `{ type: 'REPLACE_STATE', state: null }` without looking. The fieldReducer's REPLACE_STATE runs `Object.entries(action.state)` and threw `TypeError: Cannot convert undefined or null to object`, which took the whole document view down to "This Page Couldn't Load". Seen in varig (2026-10-02) on a video's Files page right after AI analysis finished, where two pollers each called `reset`; the encode's `DocumentRefresher` also resets every 5s and can collide with any other reset.

**Rule.** When `getFormState` returns no state, `reset` returns early: no REPLACE_STATE, no `setModified(false)`, no context reset. The superseding reset, if there is one, applies its own state; a failed one leaves the form as it was. The abort ref is cleared only if it still holds this reset's own controller (a newer reset's controller stays, so a third reset can still abort it).

**Not changed.** A successful reset, `replaceState`, the fieldReducer.

**Tests.** None in the fork: the Form component has no React test harness here (the `Form/*.spec.ts` files cover pure helpers only). Covered by varig's use.

**Consumer (varig).** None needed; the document views that poll and reset (the file page's analysis poller, `DocumentRefresher`) stop crashing when two resets overlap.

### 110. A tab switch lets the app edit the outgoing params: `payload-tab-will-change` (extends #78)

**Files:** `packages/ui/src/fields/Tabs/index.tsx`

**Why.** varig owns some query params per tab (the canvas tabs own `?block=`, the Content tab `?row=` / `?face=`) and dropped the foreign ones on `payload-tab-change` with its OWN `replaceState`, right after the Tabs field's. Under Next's patched history every external `replaceState` dispatches a router RESTORE, and two back to back trip a Next 16.2 action-queue bug: the second RESTORE discards the first while it is in flight, the discarded one's completion advances the queue anyway, and a queued server action starts from the PRE-switch state. Its late commit (Next's HistoryUpdater) wrote the old URL back: within ~3s of loading a Page tab with `?block=`, switching to Content and back brought `?block=` and the expanded row back (instrumented in Next's `app-router-instance.js`, 2026-10-02: `run server-action prev=?tab=page&block=…` after the switch).

**Rule.** `handleTabChange` builds the outgoing `URLSearchParams` (the new `tab` set) and, before its one `replaceState`, dispatches `payload-tab-will-change` synchronously with `detail: { params, slug }`. Listeners may edit `params` in place; whatever they leave is what the single write carries. No listener, no change. Not dispatched where the field never writes the URL (a drawer, a slug-less field).

**Not changed.** `payload-tab-change` (#22, #78) still fires after the derived tab changes, for every mover. The no-op guard, the URL shape, drawer scoping.

**Consumer (varig).** `useTabParamOwnership` (`src/lib/admin/canvas-url-state.ts`) prunes on `payload-tab-will-change`; `switchDocumentTab` (`src/lib/admin/document-tab.js`) dispatches the same event before its own write. The post-change prune stays for popstate and Next navigations and writes nothing when the edit already ran.

### 111. Every `Drawer` can be drawn by an app-registered renderer: `DrawerRendererProvider` (with a close guard for document drawers)

**Files:** `packages/ui/src/providers/DrawerRenderer/index.tsx` (new), `packages/ui/src/elements/Drawer/index.tsx`, `packages/ui/src/elements/DocumentDrawer/DrawerHeader/index.tsx`, `packages/ui/src/elements/DocumentControls/index.tsx`, `packages/ui/src/exports/client/index.ts`. SCSS untouched.

**Why.** varig draws every overlay it owns as a centred Radix dialog, and Payload's own confirms already reach that look through #82. The one Payload overlay left was the document drawer (`useDocumentDrawer`): a faceless-ui `Modal` sliding in from the right, with its own focus trap, its own Esc listener and its own header band (title + "ID: …" pill + ✕). The app wanted the drawer's FRAME to be its dialog while Payload's edit view and Form stay inside unchanged (drafts, autosave, Publish, Save), and it had to carry a "focus bridge" in five of its primitives just to coexist with faceless-ui's trap.

**Rule.**

- **`DrawerRendererProvider` / `useDrawerRenderer`** (exported from `@payloadcms/ui`), the same shape as #82 and #102: the app registers `(props: DrawerRendererProps) => ReactNode | undefined` in `admin.components.providers`. Props: `{ slug, isOpen, depth, close, requestClose, className, title, hoverTitle, Header, gutter, children }`. `depth` is the stock `useDrawerDepth()` read outside the drawer's own provider (1 = opened from a page). Return `undefined` to fall through to the stock drawer for that call. No renderer: every drawer renders exactly as before.
- **Hooked at the GENERIC `Drawer`** (`elements/Drawer/index.tsx`), so every drawer goes through it: `DocumentDrawer`, the bulk-upload drawer, the version drawer, and any future entry point that renders through `Drawer` (upstream 3.90's `ControlledDocumentDrawer` included — nothing of #111 lives in `DocumentDrawer/index.tsx`).
- **Open state stays on the modal bus.** `isOpen` is `modalState[slug].isOpen`; `openModal` / `closeModal`, `useDocumentDrawer`'s `openDrawer` / `closeDrawer` / `isDrawerOpen` and the route-change close are unchanged. Unlike the stock path (which renders nothing while closed) the renderer is called while CLOSED too, so it can animate out; it must not mount `children` while closed (a document drawer's content fetches the document on mount). `DrawerDepthProvider` wraps the renderer's output as it wraps the stock `Modal`, so nested slugs, `EditDepth` and depth are identical.
- **`requestClose` and the close guard.** The renderer wires its own exits (its ✕, Escape, a scrim click) to `requestClose`, which asks the content's guard first and closes (`closeModal(slug)`) only when nothing intercepts; `close` closes unconditionally. The guard is registered through **`useDrawerFrame()`** (`{ appRendered, setCloseGuard }`), a context `Drawer` provides: `DrawerDepthProvider` resets it to a stock frame for every level (so a stock drawer nested in an app-rendered one does not inherit it), and the app-rendered path provides `{ appRendered: true, setCloseGuard }` inside.
- **`DocumentDrawerHeader`** (rendered by the Edit view inside the drawer's Form) branches on `useDrawerFrame().appRendered`. In an app-rendered frame it renders NO header band (no title, no ID pill, no ✕, no `AfterHeader` description) — only `DocumentDrawerCloseGuard`: it registers a guard that, while `useFormModified()` is true, opens the leave-without-saving confirm and returns `true` (the drawer stays open); a pristine form returns `false` and the drawer closes. The confirm's slug is per drawer (`leave-without-saving-doc-drawer_<drawerSlug>`), so stacked drawers never open two confirms for one Escape. This RE-HOMES #101: #101's DOM listeners (`.drawer` keydown, `.drawer__close` capture click) still guard the stock path unchanged; the app-rendered path guards through `requestClose`. Only the top layer is asked, because only the top layer's exits fire.
- **`DocumentControls`**: in an app-rendered drawer the title moves into the controls bar, as on the full page. `hasCustomTitle` (the #80 Title slot) and `RenderTitle` were both skipped `isInDrawer` (#43, #80) because the stock header band carried the title; with no band they render when `isInDrawer && appRendered` — the Title slot when the collection has one, else `RenderTitle` whether or not `showTitleInControls` is set. The "Creating new <Label>" meta yields to it as it does to `showTitle`.

**Escape.** Not settled in the fork: faceless-ui's `ModalProvider` still has its document-level Esc listener (`CLOSE_LATEST_MODAL`), and the drawer's slug is still on the bus. The renderer owns Esc (varig: Radix's capture listener on the topmost layer `preventDefault()`s Radix's own close, `stopPropagation()`s so faceless-ui never hears it, and calls `requestClose`).

**Not changed.** The stock drawer (`Modal`, its SCSS, its blur, #101's listeners), `DocumentDrawerContent`, `useDocumentDrawer`, slugs, `#44` / `#58` / `#61` drawer context, faceless-ui.

**Porting note (for `app-v3.90.2`).** Nothing lives in `DocumentDrawer/index.tsx` or any DocumentDrawer entry point; `ControlledDocumentDrawer` needs nothing mirrored as long as it renders through `Drawer` (it gets the renderer) and its Edit view renders `DocumentDrawerHeader` (it gets the guard). The exports are one added block. Ported 2026-10-02 by cherry-pick onto `app-v3.90.2` (after #112/#113): checked, upstream 3.90's `ControlledDocumentDrawer` renders `DocumentDrawer`, which renders `Drawer`, so it gets the renderer and the guard with nothing mirrored; the exports block merged cleanly beside upstream's additions; the only conflict was this file's summary line.

**Consumer (varig).** `src/components/admin/drawer-renderer-provider.client.tsx` (registered in `src/payload.config.ts` `admin.components.providers`) draws `src/components/payload-ui/document-dialog.tsx`: centred, 32px from every edge, at most 1280px wide, full height; each stacked level 24px further in over a second scrim; our dialogs' fade + zoom; full screen below 768px. Its document ⋯ menu gained Copy ID (the ID pill's new home). The varig focus bridge (`use-drawer-focus-bridge.ts`, `overlay-container.ts`, the `drawerFocusBridge` prop) was deleted with it; #55 stays (harmless).

### 113. A reference the document already held is validated without the user's access (revises upstream 3.90's filterOptions access)

**Ruled 2026-10-02: KEEP.** The human reviewed the loosening against upstream's stricter rule and kept it: a reference a save ADDS is still checked against the user's read access; one the document already held is checked against `filterOptions` only. Without it, a collaborator without Files read cannot save a product that already holds a file.

**Files:** `packages/payload/src/fields/validations.ts` (+ `validations.spec.ts`)

**Why.** Upstream 3.90.0 ("fix: respect relationship filter option access") made `validateFilterOptions` look the referenced IDs up with the acting user's access (`overrideAccess ?? false`) instead of with none. That closes a real hole (linking a document you cannot read by guessing its ID), but it re-checks EVERY reference on every save, including the ones the document already held. In varig a collaborator may edit products without any files bit (`docs/permissions-model.md`: removing or keeping a held file is the host document's write, never a files bit), and a media product holds its file in an upload field with `filterOptions`. On 3.90 such a collaborator could not save the product at all ("The following field is invalid: File"), and the publish preflight (`payload.validate()`, #46/#88) refused it, so the cascade dialog showed nothing. Caught by varig's `offer-name-follow` and `publish` security suites on the v3.90.2 upgrade.

**Rule.** `validateFilterOptions` splits the value's IDs by `previousValue` (the stored value the validate call already receives): an ID the document already referenced is looked up with `overrideAccess: true`, and every ID this write ADDS is looked up with the user's access, exactly as upstream does. Both lookups still carry the field's `filterOptions`, so an unchanged reference that no longer matches them is still invalid. With `overrideAccess: true` on the operation, everything is looked up without the user, as upstream. Keys are `<collection>:<id>`, so a polymorphic reference counts as unchanged only in its own collection; a populated previous value contributes its `id`.

**Not changed.** New references, create operations (no previous value), the `false`-filter and invalid-selection messages, upstream's `disableErrors`.

**Tests.** `validations.spec.ts` → _filterOptions access (fork #113)_: a new unreadable reference is refused; an unchanged unreadable one is accepted and looked up with override while the new readable one is looked up as the user; a populated previous value counts; `overrideAccess: true` looks everything up without the user.

**Consumer (varig).** No varig change. `src/tests/security/hooks/offer-name-follow.test.js` (a products-only editor renames a media product) and `src/tests/security/actions/publish.test.js` (the smart-branch reader with no offers bucket) pass again.

### 114. graphql 17: the published packages accept `graphql ^16.8.1 || ^17.0.0`, and the fork builds and tests on 17

**Files:** `pnpm-workspace.yaml` (override `graphql: 17.0.2`), `pnpm-lock.yaml`, `packages/graphql/package.json`, `packages/payload/package.json`, `packages/next/package.json`, `packages/graphql/src/packages/graphql-query-complexity/QueryComplexity.ts` (+ new `QueryComplexity.spec.ts`), `packages/graphql/src/packages/graphql-type-json/index.ts`, `packages/graphql/src/schema/withNullableType.ts`, `packages/graphql/src/schema/fieldToSchemaMap.ts`, `vitest.config.ts`

**Why.** varig wants graphql 17 (and any app on 17 got a peer warning from Payload's `^16.8.1`). varig itself runs with `graphQL: { disable: true }`, but `@payloadcms/next` still imports `@payloadcms/graphql` (and with it graphql) for the route.

**Rule.**

- **Peers.** `payload`, `@payloadcms/next` and `@payloadcms/graphql` declare `graphql: ^16.8.1 || ^17.0.0`. The workspace override moves to `17.0.2`, so the fork compiles and tests against 17.
- **Dependencies that had to follow.** `graphql-scalars` 1.22.2 → **2.0.0** (1.x peers stop at `^16`; 2.0 drops graphql < 16 and Node 20, nothing Payload uses changed: `DateTimeResolver`, `EmailAddressResolver`). `graphql-http` `^1.22.0` → **`^1.23.1`** (1.22 peers `<=16`).
- **Query complexity rule** (the vendored `graphql-query-complexity`). graphql 17's `getVariableValues` returns `{ variableValues: { sources, coerced } }` instead of `{ coerced }`, and `getArgumentValues` / `getDirectiveValues` now take that `VariableValues` object instead of a plain map. The rule keeps whatever the installed graphql returned (`'variableValues' in result ? result.variableValues : result.coerced`) and hands it back unchanged, so it is correct on BOTH 16 and 17 at runtime. The three helpers are imported from `graphql` (root) instead of the deep `graphql/execution/values.js`, which on 16 loaded the CJS file beside an ESM root (a dual-instance risk).
- **`graphql-type-json`** imports `Kind` / `print` from `graphql` instead of the deep `graphql/language/index.js`. Its legacy `parseLiteral(ast, variables)` still works on 17 (17 calls it with `variableValues.coerced`).
- **`new GraphQLNonNull(type)`** where `type` is typed `GraphQLType`: 17's stricter brands reject it at the type level, so the three call sites cast to `GraphQLNullableType` (the runtime behaviour is unchanged; wrapping a NonNull already threw on 16).
- **Test harness.** graphql 17's `exports` has no `./package.json`, so `vitest.config.ts` resolves `graphql` itself to find the package dir. The int project also inlines `graphql-http` and `graphql-scalars`: externalized, they imported graphql 17's ESM build while the alias handed Payload the CJS build, and graphql-http's `validate()` rejected Payload's schema as "from another module or realm". (In Next this does not arise: `withPayload` externalizes `graphql`, so Node resolves one file for everyone.)

**Not changed.** Everything else in the graphql surface: v17's removals (`formatError`, positional `GraphQLError`, `getOperationRootType`, `graphql/subscription`) are not used by Payload; `defaultValue` and the scalar `serialize` / `parseValue` / `parseLiteral` names are deprecated in 17 but still work, and are left as upstream wrote them.

**Tests.** `QueryComplexity.spec.ts` (new): variables reach field arguments, `@include` / `@skip` read variables, invalid variables are reported; passes on graphql 17 and, with `graphql` aliased to the old 16.8.1 store copy, on 16. Unit (`packages/graphql`): 55 pass. Int on sqlite: `graphql` 7, `collections-graphql` 47, `custom-graphql` 1, `dataloader` 4, `globals` 13, `versions` 129, `select` 114, `localization` 147, `joins` 114, `auth` 93, `auth/jwt` 3, `auth/api-key` 26, `trash` 100, `fields` 170: all pass.

**Consumer (varig).** May move `graphql` to `^17` (Payload's GraphQL stays disabled there). Requires Node 22+ (graphql 17's engines).

### 115. The code editor runs on the app's installed `monaco-editor`, never on a CDN

**Files:** `packages/ui/src/elements/CodeEditor/monaco.ts` (new), `packages/ui/src/elements/CodeEditor/loadMonaco.ts` (new), `packages/ui/src/elements/CodeEditor/CodeEditor.tsx`, `packages/ui/src/fields/JSON/index.tsx`, `packages/richtext-lexical/src/features/blocks/premade/CodeBlock/Component/Code.tsx`, `packages/ui/package.json`, `packages/ui/bundle.js`, `packages/richtext-lexical/bundle.js`, `packages/next/bundleScss.js`

**Why.** `@monaco-editor/react` 4.7.0's loader injects jsDelivr's AMD `loader.js` and fetches monaco from the CDN at the version it pins (0.55.1) unless it is handed an instance. So the editor never used the app's own `monaco-editor`, the app had to keep its copy at exactly the CDN version (varig pinned it and tested the pin), and every admin page with a code field loaded third-party script.

**Rule.**

- **`monaco.ts`** imports `monaco-editor` and calls `loader.config({ monaco })`, the documented way to use the npm package. It also:
  - sets `self.MonacoEnvironment.getWorker` **unless the app already set a `MonacoEnvironment`**: `css`/`scss`/`less` → `css.worker`, `html`/`handlebars`/`razor` → `html.worker`, `javascript`/`typescript` → `ts.worker`, `json` → `json.worker`, anything else → `editor.worker`, each as `new Worker(new URL('monaco-editor/…', import.meta.url), { type: 'module' })` so the app's bundler emits each worker as its own chunk;
  - puts the API on `window.monaco` when nothing is there (the CDN's AMD build did; code and tests that read `window.monaco` keep working).
- **`loadMonaco()`** dynamic-imports `monaco.ts` once per page, in an effect, so monaco (which touches `window` / `document` as it evaluates) never runs on the server. **`CodeEditor` renders its shimmer until it resolves**, and only then mounts `@monaco-editor/react`'s `Editor`, whose `loader.init()` then returns the configured instance and never reaches the CDN. A chunk that failed to load logs an error and leaves the shimmer (it does not fall back to the CDN); a later mount retries.
- **Worker paths are monaco ≥ 0.56's.** 0.56 re-exported the package (`"./*": "./esm/vs/*.js"`), so the workers are `monaco-editor/editor/editor.worker.js` and `monaco-editor/languages/features/<lang>/<lang>.worker.js`. 0.55's `exports` only resolves `monaco-editor/esm/vs/...`, and no single specifier resolves on both, so the peer is **`monaco-editor: >=0.56.0`** (devDependency `0.57.0`).
- **Language namespaces.** 0.55 moved `languages.json` / `languages.typescript` to the top level (`monaco.json`, `monaco.typescript`) and 0.56 dropped the old aliases. The JSON field (schema diagnostics) and the lexical code block (TS compiler options, extra libs) read `monaco.json ?? monaco.languages.json` and `monaco.typescript ?? monaco.languages.typescript`.
- **Bundling.** `monaco-editor` and `monaco-editor/*` are external in `@payloadcms/ui`'s esbuild client bundle, so the dist's `monaco-*.js` chunk keeps `import * as monaco from "monaco-editor"` and the `new URL("monaco-editor/…", import.meta.url)` calls for the app's bundler. The three CSS-only esbuild passes (ui, richtext-lexical, next) now run as `format: 'esm'`, which only silences esbuild's empty-`import.meta` warning (their JS output is discarded).

**Not changed.** `@monaco-editor/react` 4.7.0 (still bundled into ui, so the loader the editor uses is the one `monaco.ts` configures), `CodeEditor`'s props, options and height logic, the `CodeEditor` lazy chunk.

**Verified.** A Next 16.3.8 app with a package in `node_modules` running exactly this setup against `monaco-editor@0.57.0`: `next build` (Turbopack), `next build --webpack` and `next dev` (Turbopack) all bundle the four workers as worker chunks, all three editors mount, the JSON / CSS / TypeScript workers each report their diagnostics, `window.monaco` is set, and no request leaves for jsDelivr. No `next.config` change was needed. Plus the fork's own `fields` test app (see below).

**Consumer (varig).** Provide `monaco-editor` `>=0.56.0` (e.g. `^0.57.0`) as a dependency; nothing else. No `next.config` change. Remove the test that pins `monaco-editor` to `@monaco-editor/loader`'s CDN version (`src/lib/admin/custom-css-hint.test.ts`), or re-point it at the installed package. An app that wants its own workers sets `self.MonacoEnvironment` before the editor first mounts and the fork leaves it alone.

### 116. `flattenAllFields` caches in a `WeakMap`: MongoDB version and draft operations no longer leak memory (backport of upstream v4 #18445)

**Files:** `packages/payload/src/utilities/flattenAllFields.ts` (+ new `flattenAllFields.spec.ts`), `vitest.config.ts`

**Why.** `flattenAllFields` cached its result in a module-level `Map` keyed by the fields array and wrote to it on every call. The MongoDB adapter flattens the version collection's fields on every version read and write, and `buildVersionCollectionFields` returns a fresh array each time, so every save of a versioned document (autosave included), every `draft: true` query (the admin list of a drafts collection) and every version operation added an entry that was never removed. Upstream measured 187 MB retained after 20,000 calls on a 200-field collection. varig runs on MongoDB with versioned collections. Fixed upstream only on `main` (4.0.0-canary, 2026-10-02); not on `3.x` at the time of this backport.

**Rule.** The cache is a `WeakMap`: lookups are unchanged, and an entry goes once its fields array is no longer referenced. The cache is still written on every call (not only with `cache: true`), as upstream keeps it: `sanitizeJoinField` caches a collection's fields before it is fully sanitized, and the later uncached call replaces that stale entry.

**Not ported.** Upstream's `test/versions/memory.unit.spec.ts` needs v4's `test/__helpers/memory` harness and a `test/**/*.unit.spec.ts` include the fork's unit project does not have.

**Tests.** `flattenAllFields.spec.ts` (upstream's): the same array returns the cached result; a flattened array nothing else references is garbage-collected. The second fails with the `Map` and passes with the `WeakMap`. The unit project runs with `--expose-gc` for it.

**Consumer (varig).** No change.

### 117. MongoDB counts a filtered `aggregatePaginate` query on the filter's index, not on a forced `_id` hint (backport of upstream v4 #18443)

**Files:** `packages/db-mongodb/src/utilities/aggregatePaginate.ts` (+ `test/joins/int.spec.ts`)

**Why.** A paginated `find` goes through `aggregatePaginate` when the collection has a join field (unless `joins: false`) or the sort is a relationship path, and its `totalDocs` count always hinted the `_id` index. With a `where`, that hint stops MongoDB using the index on the filtered field, so the count read every document in the collection to find the few that matched. Worst on drafts collections: draft queries always filter on `latest: true`, so every page of the admin list of such a collection scanned the whole versions collection. Results were always correct, only slow, and slower as the collection grew. The other count paths (`find.ts`, `count.ts`, `queryDrafts.ts`) already hint only an empty filter; `aggregatePaginate` lost that check when it replaced `mongoose-aggregate-paginate-v2`. Fixed upstream only on `main` (4.0.0-canary); not on `3.x` at the time of this backport.

**Rule.** The count hints `{ _id: 1 }` only when the query is empty (and `disableIndexHints` is not set), like the other count paths. With a filter, MongoDB chooses the index itself.

**Tests.** `test/joins/int.spec.ts` → _should count filtered totalDocs from the matching index entries instead of reading every doc_ (MongoDB only, upstream's, on the fork's `itDatabase`): 1,003 categories, 3 matching; with the profiler on, the count runs as `COUNT_SCAN { createdAt: 1 }` reading 3 keys and 0 documents. Fails without the fix (`IXSCAN { _id: 1 }`). `test/joins` on a MongoDB replica set: 78 pass (39 skipped are other adapters).

**Consumer (varig).** No change.

### 118. A bulk `delete` makes a fixed number of database writes, not four per document (backport of upstream v4 #17934)

**Files:** `packages/payload/src/collections/operations/delete.ts`, `packages/payload/src/utilities/checkDocumentLockStatus.ts`, `packages/payload/src/versions/deleteCollectionVersions.ts`, `packages/payload/src/versions/deleteScheduledPublishJobs.ts` (+ `test/collections-rest/int.spec.ts`, new `test/collections-rest/bulk-delete-rollback.int.spec.ts`, new `test/locked-documents/bulk-delete.int.spec.ts`, `test/database/postgres-logs.int.spec.ts`)

**Why.** `payload.delete({ where })` loaded the matching documents and then issued four writes per document (lock cleanup, version delete, scheduled-job delete, `deleteOne`), so query count grew with N and large deletes could exhaust a connection pool. Upstream measured 13 / 85 / 805 queries for 2 / 20 / 200 documents before, 8 for each after. Fixed upstream only on `main` (4.0.0-canary); not on `3.x` at the time of this backport.

**Rule.** `delete.ts` runs in three phases:

1. **Per document, before:** locked documents are found in one query (`getLockedDocumentIds`) and reported as `Locked` errors. The unlocked documents' locks are cleared in one write (`deleteDocumentLocks`). `beforeDelete` and file cleanup run per document; a document whose hook throws is reported and left out.
2. **Batched writes behind `id in [...]`:** versions (`deleteCollectionVersions` takes an optional plural `ids`), scheduled publish jobs (`deleteScheduledPublishJobs`, likewise), then one `deleteMany`.
3. **Per document, after:** `afterRead` (fields and collection) and `afterDelete`.

The result shape is unchanged. A failed `deleteMany` is reported against every document in the batch with a message saying so, instead of the driver error repeated per id. `bulkOperationsSingleTransaction` adapters keep the per-document path (one transaction per document). `checkDocumentLockStatus` itself is untouched, so `update`, `deleteByID` and globals are unaffected.

**Not changed.** Access control (`access.delete` is still merged into the query before `db.find()`), hook order within a document, `deleteByID`.

**Tests.** Upstream's: the bulk strategy test (deleting 10× the documents costs no more `deleteMany` calls), a rollback test (a failed batch leaves every document in place), locked documents in a bulk delete, and the Postgres query-count test. MongoDB replica set: `collections-rest` 128, `bulk-delete-rollback` 1, `locked-documents` 14, `versions` 129, `trash` 100: all pass. SQLite: `collections-rest` 128, `bulk-delete-rollback` 1, `locked-documents` 14: all pass. The Postgres-only query-count test was not run (no Postgres server on this machine).

**Consumer (varig).** No change. Hooks see the same calls; only the writes between them are batched.

### 119. A read operation never rolls back the caller's transaction (backport of upstream v4 #17748)

**Files:** `packages/payload/src/utilities/killTransaction.ts` (doc comment), and the 15 operations that never open a transaction: `auth/operations/access.ts`, `auth/operations/auth.ts`, `collections/operations/{count,countVersions,docAccess,find,findByID,findDistinct,findVersionByID,findVersions}.ts`, `globals/operations/{countGlobalVersions,docAccess,findOne,findVersionByID,findVersions}.ts` (+ `test/database/int.spec.ts`, `test/trash/config.ts`, `test/trash/int.spec.ts`, new `test/trash/collections/Registrations/index.ts`)

**Why.** Every read operation wrapped its body in `try { … } catch { await killTransaction(req); throw }`, but none of them calls `initTransaction`, so none owns a transaction. `req` is shared with the caller, so a read that failed inside a write's hook rolled back the WRITE's transaction and deleted `req.transactionID`. When the hook swallowed the error (`findByID(...).catch(() => null)`), the damage was silent: the outer operation went on to `commitTransaction`, which no-ops with the session gone. On Postgres the client got a 201 with a real id and no row was written; on MongoDB the writes before the failed read were aborted and those after it ran with no session, outside any transaction. Payload's own `folders/hooks/ensureSafeCollectionsChange.ts` does exactly this (a `findByID` of the parent folder with `req` and an empty `catch`). On MongoDB this needs transactions, i.e. a `replicaSet` in the connection: varig's production plan (`docs/deployment.md`, three-member replica set) turns them on. Fixed upstream only on `main` (4.0.0-canary, upstream issue #17723); not on `3.x` at the time of this backport.

**Rule.** The 15 operations drop the outer `try` / `catch` and the `killTransaction` import; their bodies are unchanged (re-indented only). An error that propagates is still rolled back by the operation that owns the transaction, in its own `catch`; an error a hook catches now leaves the transaction intact, so it commits. `killTransaction` documents the rule: only an operation whose own `initTransaction` returned `true` may call it.

**Ported by hand.** Upstream's diff is mostly re-indentation against v4's versions of these files, and all 13 conflicts were drift, none against fork changes. The change was re-applied to the fork's files (a script removed exactly the import, the `try {` line and the four-line `catch`, then Prettier re-wrapped). Upstream's regenerated `test/trash/payload-types.ts` is not ported.

**Tests.** Upstream's: `test/database` → _should not roll back the caller transaction when a nested read throws_; `test/trash` → a `registrations` collection whose `afterChange` hook reads a trashed post and swallows the NotFound, created through the Local API and over REST, must persist. All three fail without the fix. MongoDB replica set: `database` 163, `trash` 102: pass. SQLite: `database` 153, `trash` 102: pass (one unrelated `createGlobal` timestamp test failed once and passed on two reruns and alone).

**Consumer (varig).** No change.

### 120. A server error stands until the user acts on its field (an autosave no longer wipes a refused submit's errors)

**Files:** `packages/ui/src/forms/Form/standingServerErrors.ts` (new), `packages/ui/src/forms/Form/standingServerErrors.spec.ts` (new), `packages/ui/src/forms/Form/fieldReducer.ts`, `packages/ui/src/forms/Form/mergeServerFormState.ts`, `packages/ui/src/forms/Form/index.tsx`, `packages/ui/src/forms/Form/types.ts`, `packages/payload/src/admin/forms/Form.ts`

**Why.** A refused submit puts the server's field errors into form state (`ADD_SERVER_ERRORS`, `valid: false` + `errorMessage`), and the field shows it while `submitted` is true (`showError` is `!valid && submitted`). The next server merge took it away: an autosave is a draft the server does not validate, `mergeServerFormState` marks every field it returns `valid` (`incomingField.valid !== false` → `true`), and the successful autosave then reset `submitted` to `false`. The onChange form-state request merges the same way. So a refused Publish painted "Name this offer first" on an empty name, the user typed in another field, and a second later the frame and the sentence were gone while the name was still empty: nothing the user did had answered it. varig had papered over it in its Publish button (`standing-refusal.ts`: remember each refused field's value, and on every form-state change put the error back while the value was unchanged).

**Rule.** A server error stands until the user acts on its field, or the server judges the document again.

- **The stamp.** `ADD_SERVER_ERRORS` stamps every field it marks with `FieldState.serverError = { message, value }` (the value the field held when the error arrived; `undefined` and `null` both mean empty). Client-only: the server never writes it.
- **It holds.** While the stamp stands, `mergeServerFormState` keeps the field `valid: false` with the stamped message whatever the server returned, and puts the field back into its parents' `errorPaths` (which a merge empties when the server sends none), so a tab or group still counts it. An `UPDATE` that does not change the value (a client validation pass, a re-render) cannot validate it away either.
- **It goes** when the field's VALUE changes (an `UPDATE` whose value differs from the stamped one: the user acted on it, and Payload's own validation takes over), when the server validates the whole document again, and with the state (`REPLACE_STATE`: a reset, a revert).
- **The server judging again** is a new action, **`CLEAR_SERVER_ERRORS`** (drop every stamp, mark those fields valid, take them out of `errorPaths`). `Form` dispatches it before it applies the answer to a submit the server VALIDATES (anything but a `_status: 'draft'` submit on a collection without `validate` drafts): an accepted submit clears every standing error, and a validated refusal replaces them with its own (`CLEAR_SERVER_ERRORS` then `ADD_SERVER_ERRORS`). A refusal with no field errors (a 5xx, a hook's message) clears nothing. An app that applies a whole-document verdict itself (varig's publish pre-flight) dispatches the same pair.
- **Still visible.** After a draft the server did not validate, `Form` sets `submitted` to whether any stamp still stands (it used to reset it to `false`), on success and on a failed draft alike, so the kept errors keep showing.

**Not changed.** Client-side validation on submit, a submit the server validates, upstream's merge rules for values and rows, `FieldErrorsToast` and the toasts of #94, #97, #99.

**Tests.** `standingServerErrors.spec.ts` (unit project, 11): the stamp; an autosave merge keeps the error on an untouched field and its parent's error path, explicit-values merges too; a changed value lets it go (typing and deleting back counts as answered); a value-preserving update cannot validate it away; null and undefined are one empty value; `CLEAR_SERVER_ERRORS` drops them and a new refusal stands on its own fields only; `REPLACE_STATE` takes them with the state. Nine of the eleven fail with upstream's reducer and merge. The `Form` component itself has no React harness here (as #109); its two `setSubmitted` sites and the two dispatches are covered by varig's use.

**Consumer (varig).** Its workaround is deleted: `src/lib/admin/standing-refusal.ts` (+ its test) and the Publish button's standing-refusal wiring (`publish-with-cascade.client.jsx`: the ref, the reconcile on every form-state change, the revert listener). The pre-flight's refusal now dispatches `CLEAR_SERVER_ERRORS` before `ADD_SERVER_ERRORS`. The rule stays pinned in varig by a test of the installed reducer.

### 121. A document drawer can open on a tab: `initialTab`

**Files:** `packages/ui/src/elements/DocumentDrawer/types.ts`, `packages/ui/src/elements/DocumentDrawer/Provider.tsx`, `packages/ui/src/elements/DocumentDrawer/DrawerContent.tsx`, `packages/ui/src/fields/Tabs/resolveTabIndex.ts` (+ `.spec.ts`), `packages/ui/src/fields/Tabs/index.tsx`

**Why.** Inside a document drawer a Tabs field keeps its tab locally and never reads `?tab=` (#59, #78), and nothing else could say which tab to start on, so every drawer opened on the first visible tab. varig opens an offer from a product's Sell tab, where the thing the merchant came for is the price, so its dialog should open on the offer's own Sell tab; it got there with a hidden `ui` field that found the Sell tab button in the DOM and clicked it once the strip painted (a first frame on Card, a click through the DOM, a component on the offer schema only for this).

**Rule.** `DocumentDrawerProps.initialTab?: string` (so `<DocumentDrawer initialTab="sell" />` from `useDocumentDrawer`), carried on the drawer context (`DocumentDrawerContextProps.initialTab`) beside `hideTabs`. A Tabs field inside the drawer passes it to `resolveActiveTabIndex` as `initialSlug`, below the local click and above the first visible tab: `?tab=` param (never read in a drawer) → local click → the initial slug, resolved condition-aware like the param (`indexOfSlug`) → the first visible tab. So the drawer's first render is already on that tab, a click still moves it, and a slug that names no visible tab (hidden by a condition or by `hideTabs`) falls back to the first visible one. Every Tabs field in the drawer resolves it independently by slug; one whose tabs carry no such slug is unaffected. A full page never reads it (the context exists only in a drawer).

**Not changed.** `?tab=` on the full page (#78), drawer scoping (#59), `hideTabs` (#58), `payload-tab-change` (never fired from a drawer).

**Tests.** `resolveTabIndex.spec.ts` (unit): opens on the initial slug when nothing else is set; a click moves off it; an unknown or empty slug falls back to the first visible tab; the URL param still wins where one is read. The first fails without the change.

**Consumer (varig).** `src/components/admin/product-sell-offers.client.jsx` opens every offer dialog (a row's ✎, the solo's create) with `initialTab={OfferSellTabSlug}`; the hidden opener (`offers/offer-dialog-tab.client.tsx`, its `openTab` drawer-context key and its test) is deleted.

### 122. A bare group keeps no gutter on a phone (the small-break `--gutter` rule no longer beats `--bare`)

**File:** `packages/ui/src/fields/Group/index.scss` (+ `index.spec.ts`)

**Why.** `.group-field--gutter` sets `border-left` and `padding-left: $baseline` and `.group-field--bare` (#66) zeroes margin, padding and border after it, so on a desktop a bare group nested in another group (which gets the gutter modifier) sits flush. Inside `@include small-break` the stylesheet sets `&--gutter { padding-left: var(--gutter-h) }` again, AFTER `--bare` and at the same specificity, so below 768px every bare nested group stepped 16px right with no border to explain it. varig measured it on an offer's Sell tab: Type at one inset, Payment Platform at another, Enable Installments at a third, and undid it with a Sell-scoped rule.

**Rule.** The small-break gutter rule reads `&--gutter:not(.group-field--bare)`. A bare group has no gutter at any width; a chrome (non-bare) gutter group keeps its phone gutter.

**Tests.** `index.spec.ts` (unit) compiles the real stylesheet with the build's `sass` and runs the cascade for `.group-field.group-field--bare.group-field--gutter`: no padding and no border on a desktop, no padding on a phone (fails without the change: `var(--gutter-h)`), and a chrome gutter group still gets `var(--gutter-h)` on a phone.

**Consumer (varig).** The Sell-scoped `.offer-sell-split .group-field--bare.group-field--gutter` rule in `src/app/(payload)/admin/custom.css` is deleted.

### 123. An autosave marks its new draft version before the request (the version counters never lag the form)

**Files:** `packages/ui/src/elements/Autosave/markDraftVersion.ts` (new, + `.spec.ts`), `packages/ui/src/elements/Autosave/index.tsx`

**Why.** Measured in varig (a console probe on every render of its Publish button, in an offer's document dialog): at rest the document's facts are right (`hasPublishedDoc: true`, `unpublishedVersionCount: 0`, `modified: false`); after the first edit, the autosave's PATCH returned, `Form.submit` cleared `modified` at once, and only after the Edit view's `onSave` had fetched a fresh form state did Autosave run `setUnpublishedVersionCount(prev + 1)`. For that round trip (25 ms measured idle, longer under load) a published document with a draft just written read `modified: false, unpublishedVersionCount: 0`, which is "nothing to publish". Any control keyed on those facts (a Publish button shown only when something is pending, Payload's own `Status`, a disabled-when-pristine Publish) dropped out and came back on the first autosave after every publish, on the full page and in a drawer alike. varig had read it as "a drawer's counters lag" and kept Publish up in every drawer at rest, so an untouched published offer read "◉ Published [Publish Changes]".

**Rule.** `submitDraftWithVersionMark(marks, send)`: when the autosave writes a NEW version (the most recent one is not an autosave), it sets `mostRecentVersionIsAutosaved` and bumps `unpublishedVersionCount` BEFORE it sends, then takes both back if the submit is refused, sends nothing (an invalid form) or throws. An autosave over an autosaved version updates that version in place and marks nothing, as before. The form stays `modified` after a refused draft (Form's own rule), so the pending state holds either way.

**Not changed.** What is sent (`autosave=true&draft=true`, the `incrementVersionCount` context), the Edit view's `onSave`, `Form.submit`'s order, the stock `PublishButton` rule.

**Tests.** `markDraftVersion.spec.ts` (unit, 5): the counters already say a draft is pending while the request is in flight (fails with the old order); no mark over an autosaved version; a refused draft, a send-nothing submit and a throw each take the mark back.

**Consumer (varig).** `publish-with-cascade.client.jsx` drops its drawer exceptions (Publish always shown and always enabled in a dialog); a dialog now hides Publish at rest and shows it on an unpublished edit, exactly like the full page. varig pins the installed helper (`src/tests/unit/autosave-draft-version-mark.test.js`).

### 124. The header breadcrumb scrolls inside its own band (a long trail never widens the page)

**Files:** `packages/ui/src/elements/AppHeader/index.scss` (+ `index.spec.ts`)

**Why.** `.app-header__step-nav-wrapper` hides its scrollbar (`::-webkit-scrollbar { display: none }`) and the trail draws a sticky fade at its right end, so upstream meant the trail to scroll in place, but the wrapper never said `overflow` and, as a flex item with the default `min-width: auto`, could not shrink below its content. On a 390px phone a long trail pushed past the header and widened the whole document: varig measured a solo offer's three crumbs (Products / <product> / <offer>) at 394px in a 358px band, and every tab of the page scrolled ~20px sideways (`documentElement.scrollWidth` 410 at a 390 viewport). varig undid it with a rule in its `admin/custom.css`.

**Rule.** The wrapper gets `min-width: 0`, `overflow-x: auto`, `overflow-y: hidden`, `overscroll-behavior-x: contain` and `scrollbar-width: none` (Firefox's half of the hidden scrollbar). The trail scrolls sideways inside its band; the page's width is the viewport's.

**Not changed.** The StepNav itself (its fade, truncation, #73's title override, #104's acting step), the header's other bands, the small-break hiding of the step header.

**Tests.** `index.spec.ts` (unit) compiles the real stylesheet and reads the wrapper's rule outside any media query: `overflow-x: auto`, `overflow-y: hidden`, `min-width: 0`, `scrollbar-width: none`. All three cases fail without the change.

**Consumer (varig).** The `.app-header__step-nav-wrapper` rule in `src/app/(payload)/admin/custom.css` (2026-10-05) and its text-pinning convention test (`src/tests/conventions/breadcrumb-no-page-scroll.test.js`) are deleted.

### 125. A delete's afterDelete hooks run even when the deleted document's read throws

**Files:** `packages/payload/src/collections/operations/utilities/readDeletedDoc.ts` (new), `packages/payload/src/collections/operations/deleteByID.ts`, `packages/payload/src/collections/operations/delete.ts` (+ new `test/collections-rest/delete-read-failure.int.spec.ts`)

**Why.** A delete runs: database delete, then the deleted document's READ (field `afterRead` hooks, which is where `@payloadcms/plugin-cloud-storage` builds `url` through the app's `generateURL`, then collection `afterRead` hooks), then `afterDelete`, then `afterOperation`. The read only shapes the answer, but a throw in it left the operation: the row was already gone and no `afterDelete` hook ran. `afterDelete` is where a collection cleans up what the row owned, so the clean-up was skipped for good. varig measured it 2026-10-13: its `generateURL` called Next's `headers()` with no request scope (the Design Lab's Start Over, run as a node script), every file delete threw in the read, and its files `afterDelete` purge never ran: 96 orphaned R2 objects a store on four stores and storage meters that never dropped. varig fixed that one trigger; this fixes the ordering, so the next one cannot do the same. In a bulk `delete` (#118) the document was gone and reported as an error with its `afterDelete` skipped; under a transaction `deleteByID` rolled the delete back after the read, which is a different answer for the same fault.

**Rule.** The read of a deleted document runs inside `readDeletedDoc`. When it succeeds nothing changes. When it throws, the error is logged (`payload.logger.error`, naming the collection and id) and the operation carries on: `afterDelete` hooks get the STORED document (as the adapter returned it, with every field the clean-up needs), `afterOperation` runs, the transaction commits, and the answer is `{ id }` (plus `collection` for an auth collection, `unreadDeletedDoc`), never the stored document, which has not been through field read access or `hidden` stripping. In a bulk delete the document is in `docs` as `{ id }` and is not in `errors`. Both bulk paths (batched and `bulkOperationsSingleTransaction`) share the one `runAfterDeleteWork`.

**Not changed.** Everything before the database delete (access, `beforeDelete`, locks, versions, scheduled jobs), and errors thrown by an `afterDelete` or `afterOperation` hook themselves: they propagate as before. Soft delete (trash) is an update and is untouched.

**Tests.** `test/collections-rest/delete-read-failure.int.spec.ts` (int, 4): `deleteByID` with a field `afterRead` that throws (the storage plugin's shape) resolves `{ id }`, runs `afterDelete` with the stored document and `afterOperation`, logs, and the row is gone; the same with a collection `afterRead`; a read that succeeds answers and hooks exactly as before; a bulk delete where one document's read throws deletes both, hooks both, and reports no error. The three failure cases fail without the change. SQLite and a standalone MongoDB (no transactions, varig's dev shape): 4 pass each. Regression on both: `collections-rest` 133, `hooks` 44 / 45, `locked-documents` 14, `trash` 102 pass; `uploads` 143 of 146 on both, the same three (re-upload where-query, the allow-list URL filter, `withoutReduction`) failing identically without the change.

**Consumer (varig).** No API change. `src/tests/security/hooks/files-delete-outside-request.test.js` pins it from varig: a file whose storage `afterRead` throws for a reason other than `generateURL` still leaves the bucket and the meter. `docs/storage-architecture.md` → _Immediate Cleanup_ no longer says the purge depends on the read.

---

### 126. An SVG or XML client upload is read whole before its safety check

**Files:** `packages/payload/src/uploads/getFileContentRequirement.ts`, `packages/payload/src/uploads/getFileFromClientUpload.ts` (+ cases in `getFileContentRequirement.spec.ts`)

**Why.** With `clientUploads` and `disableLocalStorage`, a client upload's bytes are fetched back only as far as `getFileContentRequirement` asks: `'header'` (the first 1 MB) for an image, `'none'` (no bytes) for anything else without an allow-list. The SVG / XML safety check (`checkFileRestrictions` → `inspectSvg`) parses the WHOLE document, so: an SVG over 1 MB was cut mid-document and refused as "SVG file contains potentially harmful content"; and an SVG declared `text/xml` (or `application/xml`) got `'none'`, zero bytes, was not recognised as an SVG and was never inspected at all, so an unsafe SVG could pass by declaring the wrong type. varig hit the first shape 2026-10-18 under 1 MB too (its own probe stopped at the first network chunk; fixed in varig), which is how the gap was found.

**Rule.** Before the image / animation reading, an upload that `uploadRequiresServerValidation` (an `.svg` / `.xml` NAME or an SVG / XML mime type, unless `allowRestrictedFileTypes`) requires `'full'`. `getFileFromClientUpload` passes the upload's `filename` in; without a name the mime type alone decides (an empty name never reaches the filename sanitiser, which throws on it).

**Not changed.** Every other type's requirement; `allowRestrictedFileTypes: true` keeps the old reading (no server validation runs then).

**Tests.** `getFileContentRequirement.spec.ts`: `image/svg+xml`, `text/xml`, `application/xml` → `'full'`; a `.svg` name declared `application/octet-stream` → `'full'`; `allowRestrictedFileTypes` keeps `'header'`. The `packages/payload/src/uploads` specs: 284 pass.

**Consumer (varig).** No API change. varig's own probe reads an SVG whole too (`src/lib/admin/upload/upload-doors.server.js`, `src/tests/unit/svg-upload-probe.test.js`).

---

### 127. A delete whose row another writer removed first answers NotFound (no hook runs on nothing) (fixes #125)

**Files:** `packages/payload/src/collections/operations/deleteByID.ts`, `packages/payload/src/collections/operations/delete.ts` (+ new `test/collections-rest/delete-row-gone.int.spec.ts`)

**Why.** `deleteByID` reads the row (`db.findOne`), runs `beforeDelete`, locks, files, versions, then the database delete. When another writer removes the row in between (a second deleter, a hook cascading to a sibling), the adapter's `deleteOne` finds nothing and returns `null` (MongoDB's `findOneAndDelete`, drizzle's `findFirst`). Upstream then threw a TypeError in the read-back. #125 made the read-back non-fatal, so that throw was caught, logged, and the operation carried on: every `afterDelete` hook ran with `doc: null` and `unreadDeletedDoc(null)` threw last. varig saw it 2026-10-21 in its store-deletion job (`Cannot read properties of null (reading 'store')`, `(reading 'generated')` from its files `afterDelete`). In a bulk delete under `bulkOperationsSingleTransaction` the per-document `deleteOne` ran with `returning: false`, so a row already gone was invisible and its `afterDelete` hooks ran for a delete that was not this one.

**Rule.** A database delete that returns no document means the row was already gone: the delete that happened is someone else's, and it ran its own hooks.

- **`deleteByID`** throws `NotFound` (the same error, message and status as a delete of an id that never existed) straight after `deleteOne`, before the auth `collection` property, preferences, the read-back, `afterDelete` and `afterOperation`. The operation's `catch` rolls back what it wrote under a transaction.
- **Bulk, one transaction per document** (`bulkOperationsSingleTransaction`): the per-document `deleteOne` asks for the row back (`select: { id: true }`, so only the id travels), and an empty answer is a `NotFound` for that id in `errors`; its transaction rolls back; no `afterRead` / `afterDelete` for it; the other documents are unaffected.

**#125 kept.** A read-back that THROWS on a row this delete did remove still logs, runs `afterDelete` with the stored document and answers `{ id }`. #125 is only no longer reachable with a `null` document.

**Not changed (a known gap, closed by #128).** The batched bulk path (#118: one `deleteMany` behind `id in [...]`) cannot tell which ids it removed: the adapter's `deleteMany` returns nothing. A row another writer removed between the bulk `find` and the `deleteMany` still runs this operation's `afterDelete` hooks, on the document as the `find` returned it (never on `null`, so nothing throws), and is reported in `docs`. Closing it needs `deleteMany` to return the removed ids from every adapter.

**Tests.** `test/collections-rest/delete-row-gone.int.spec.ts` (int, 4; the concurrent writer is a `beforeDelete` hook that removes the row through the adapter): `deleteByID` rejects `NotFound` (404) with no collection `afterRead` and no `afterDelete`; its error is the same class, message and status as a delete of a missing id; a single-transaction bulk delete reports the removed id as one error, deletes and hooks the other; the batched bulk delete never hands a hook `null`. The first three fail without the change (TypeError `Cannot read properties of null (reading 'title')`). SQLite and a standalone MongoDB: 4 pass each, with #125's 4. Regression on both: `collections-rest` 137, `hooks` 44 / 45, `locked-documents` 14, `trash` 102 pass; `database` 158 on SQLite.

**Consumer (varig).** No API change. Its store-deletion job (`server/cron/jobs/store-deletion.mjs`) already counts a `NotFound` delete as a row already gone; a row another writer takes mid-delete now lands there instead of in its "row still there?" fallback.

---

### 128. A batched bulk delete hooks and reports only the rows it removed: `deleteMany({ returnIDs })` (closes #127's gap)

**Files:** `packages/payload/src/database/types.ts` (+ `DeleteManyResult` export in `index.ts`), `packages/payload/src/collections/operations/delete.ts`, `packages/db-mongodb/src/deleteMany.ts`, `packages/drizzle/src/deleteMany.ts`, `packages/drizzle/src/postgres/deleteWhere.ts`, `packages/drizzle/src/sqlite/deleteWhere.ts`, the `DeleteWhere` type in `packages/drizzle/src/{types,postgres/types,sqlite/types}.ts`, `packages/db-sqlite/src/types.ts`, `packages/db-d1-sqlite/src/types.ts` (+ `test/collections-rest/delete-row-gone.int.spec.ts`)

**Why.** #127 left the batched bulk path (#118: one `deleteMany` behind `id in [...]`) blind: the adapters' `deleteMany` returned nothing, so a row another writer removed between the bulk `find` and the `deleteMany` still got THIS delete's read, `afterDelete` and `afterOperation` (its hooks ran twice, once per deleter) and was reported in `docs` as deleted.

**Rule.**

- **The adapter contract.** `DeleteManyArgs` takes an opt-in `returnIDs?: boolean`. Asked, an adapter resolves `{ ids }` (`DeleteManyResult`): the ids THIS call removed, as a read returns them, and never one another writer removed first. Not asked, it resolves nothing, as before, so every other caller (versions, locks, preferences, jobs, KV) is untouched. `DeleteMany` now returns `Promise<DeleteManyResult | void>`: an adapter outside the fork that ignores the flag still type-checks, and `undefined` means "unknown", never "nothing removed".
- **Postgres, Vercel Postgres, SQLite, D1 (drizzle).** One statement: `DELETE … RETURNING id` (the dialects' `deleteWhere` takes `returningIDs`). Exact with no race window: the statement returns only rows it removed itself. A `where` with joins still reads the ids first (unchanged), and the DELETE's own RETURNING still decides.
- **MongoDB.** It has no `DELETE … RETURNING`, and `deleteMany`'s `deletedCount` says how many, never which, so a count that falls short cannot be attributed. The adapter reads the matching `_id`s first, then:
  - **inside a transaction** (a replica set): one `deleteMany` over those ids (ANDed with the query). The read saw the transaction's snapshot; a document another writer removes after it makes the `deleteMany` fail with a write conflict instead of skipping it, so every candidate is removed by this statement or the statement throws. A short count (only possible on a compatibility layer without snapshot write conflicts) is logged as a warning and answers "unknown" (no `ids`), which the operation treats as before #128.
  - **without a transaction** (a standalone server, or transactions off: varig's dev shape): one `deleteOne` per id (ANDed with the query), sent together. Each `deletedCount` (0 or 1) says whether THIS call removed that document, so there is no race window, at one write per document instead of one per batch. MongoDB 8's client-level `bulkWrite` with `verboseResults` could do it in one command; it is not used because older servers and the compatibility layers lack it.
- **The batched bulk path** asks `deleteMany({ returnIDs: true })`. A deletable document whose id is not in the answer is reported as a `NotFound` for that id in `errors` (the same error #127 gives the per-document paths: message `general:notFound`, 404, public) with no read, no `afterDelete`, and it is not in the `docs` that `afterOperation` sees. The others run exactly as before.

**Known behaviour, unchanged.** On a MongoDB replica set, another writer OUTSIDE this delete's transaction that removes a row after the transaction's snapshot makes the batch's `deleteMany` fail with a write conflict: the whole batch is reported failed (#118's batch message) and rolled back, nothing deleted, no hooks. That was already so; it is correct but coarse (a retry would succeed). Postgres (READ COMMITTED) lets the batch through and reports the raced row `NotFound`.

**#125 / #127 kept.** A read-back that throws on a row this delete removed still logs and runs `afterDelete` with the stored document. `deleteByID` and the `bulkOperationsSingleTransaction` path are untouched.

**Tests.** `test/collections-rest/delete-row-gone.int.spec.ts` (int, now 10): the batched test is strict now (of three rows, the one a `beforeDelete` hook removes through the adapter is one `NotFound` error with the missing-id message, gets no read, no `afterDelete`, and is not in `afterOperation`'s docs; the other two are deleted and hooked once each); an unraced batch has no errors; a writer OUTSIDE the transaction never gets the gone row hooked (and on a Mongo replica set the batch fails whole, as above); the adapter's `deleteMany({ returnIDs })` returns exactly the removed ids (and ids that compare equal to a document's id), `{ ids: [] }` on no match, `undefined` without the flag, and inside a transaction leaves out a row removed earlier in it. #127's two rollback tests now expect the row back where the database runs transactions (their simulated writer shares the delete's transaction, so a NotFound rolls its removal back too): they failed on a replica set before. The strict batched test fails without the change. SQLite, a standalone MongoDB 8.3, a single-node MongoDB replica set and Postgres 16 (a throwaway database; a minimal posts-only config, since `collections-rest`'s point field needs PostGIS, which the local server lacks): 14 pass each with #125's 4. Regression, SQLite / standalone MongoDB / replica set: `collections-rest` 143 each, `hooks` 44 / 45 / 45, `locked-documents` 14, `trash` 102, `database` 158 / 163 / 166 pass (the standalone's 3 failures are `database`'s transaction tests, which need a replica set; they pass on the replica set). The `packages/db-mongodb`, `packages/drizzle` and `packages/payload/src/{collections,database}` unit specs: 148 pass. Postgres regression suites not run: their configs need PostGIS.

**Consumer (varig).** No API change. Its store-deletion job deletes by id (`deleteByID`, #127's path). Its bulk `payload.delete({ where })` callers (`deleteOwned` in `src/lib/admin/file-parent-hooks.ts`, `deleteVersionRoot`, `deleteRowInteractionsNotIn`, the quiz-attempt trim) now count only rows they removed; a raced row lands in `errors` as `NotFound`.

---

### 129. An edit drawer on a drafted collection writes the draft by default: `saveMode` resolves to `'createEdit'` (extends #61, revises #45)

**Files:** `packages/ui/src/elements/DocumentDrawer/resolveDrawerSaveMode.ts` (new), `packages/ui/src/elements/DocumentDrawer/resolveDrawerSaveMode.spec.ts` (new), `packages/ui/src/elements/DocumentControls/index.tsx`, `packages/ui/src/elements/DocumentDrawer/DrawerContent.tsx`

**Why.** #61 made the drawer's save behaviour selectable but kept #45's `'saveAndAdd'` as the default for every drawer. On an EXISTING document of a collection with drafts, `'saveAndAdd'` draws a lone **Save**: it submits without `draft=true`, so the form's `_status` (`published` on a published document) goes straight onto the live document. No autosave, no Publish, no draft: any drawer that forgot to pass `saveMode: 'createEdit'` (varig's Pairs Well With ✎ on a product, 2026-10-22) published every edit, and so did Payload's own relationship-field ✎ drawers on a drafted collection.

**Rule.** `resolveDrawerSaveMode({ draftsEnabled, isCreateDrawer, saveMode })`, the one place the mode is resolved (`DocumentControls` and `DocumentDrawerContent` both call it):

| Drawer                                   | `saveMode` named | Resolves to              |
| ---------------------------------------- | ---------------- | ------------------------ |
| any                                      | yes              | the named mode           |
| EDIT (has an id), collection with drafts | no               | **`'createEdit'`** (new) |
| CREATE (no id), drafts or not            | no               | `'saveAndAdd'` (#45)     |
| EDIT, collection without drafts          | no               | `'saveAndAdd'` (#45)     |

So an unnamed edit drawer on a drafted collection behaves like the full page: autosave into the draft, Publish to go live, the status in the bar, and it stays open across saves.

**Create is unchanged, on purpose.** A create drawer's "Save & Add" submits the form's `_status` default (`draft`), so it creates a DRAFT, never a live document: nothing bypasses the draft workflow there. Closing with the new id is what a relationship's "add new" exists for, and Save Draft + Publish in a create drawer is a per-call-site product choice that also needs its labels (`createLabels`), so a caller still opts in with `saveMode: 'createEdit'`. A non-drafted collection's Save is its only write, as on the full page.

**`'createEdit'` EDIT controls now match the full page exactly.** #61 drew a lone Publish there, assuming autosave. Now that the mode is the default for ANY drafted edit drawer, a drafted collection WITHOUT autosave (or with `autosave.showSaveDraftButton`) also gets **Save Draft** beside Publish, the stock rule (`!autosaveEnabled || showSaveDraftButton`); otherwise its draft could not be saved at all. An autosave collection without `showSaveDraftButton` (all of varig's drafted collections) renders exactly as before.

**Not changed.** The `'saveAndAdd'` and `'default'` modes, the create drawer's close-on-save, the server's skipped auto-draft in drawers (#45), the ⋯ menu (#45 / #91), the app-rendered frame (#111).

**Tests.** `resolveDrawerSaveMode.spec.ts` (unit, 4): an unnamed edit drawer on a drafted collection is `'createEdit'`; an unnamed create drawer on one stays `'saveAndAdd'`; a collection without drafts stays `'saveAndAdd'` either way; a named mode always wins (every mode × drafts × create).

**Consumer (varig).** The explicit `drawerContext={{ saveMode: 'createEdit' }}` on its EDIT drawers (the Pairs Well With ✎, the offers list's Edit) became the default and was dropped; the Sell tab's CREATE drawers keep it (with their `createLabels`). Its convention test (`src/tests/conventions/drafted-drawer-save-mode.test.js`) now fails a drawer on a drafted collection that names any other mode, and pins the installed fork at or after this release.

---

### 130. MongoDB ends every sort on `_id`: rows that tie keep one order, and a page walk shows each exactly once (with the compound indexes the default sorts walk, and `id` in a collection's `indexes`)

**Files:** `packages/db-mongodb/src/queries/buildSortParam.ts` (+ `toMongoSort`), `packages/db-mongodb/src/utilities/buildJoinAggregation.ts`, `packages/db-mongodb/src/utilities/resolveJoins.ts`, `packages/db-mongodb/src/models/sortIndexes.ts` (new), `packages/db-mongodb/src/init.ts`, `packages/db-mongodb/src/models/buildSchema.ts` (`compoundIndexPath`), `packages/payload/src/collections/config/sanitizeCompoundIndexes.ts`, the `disableFallbackSort` JSDoc in `packages/db-mongodb/src/index.ts` (+ `buildSortParam.spec.ts`, `models/sortIndexes.spec.ts` (new), `test/sort/int.spec.ts`, `test/joins/int.spec.ts`)

**Why.** MongoDB returns rows that tie on every sort key in no fixed order, so they swap places between two loads of the same page, and with `limit` / `page` one row can show on two pages while another shows on none. Upstream guards a sort on a non-unique field with a `-createdAt` fallback, and a collection with timestamps sorts on `-createdAt` alone by default, but `createdAt` is not unique either: varig's Files list (a folder upload creates ~60 files within a few milliseconds) reshuffled its rows on every refresh, and a row could be on page 1 and again on page 2. A sort on a unique field is no exception, since a sparse unique index (every non-required, localized or drafted unique field) lets every document without the value tie on null.

**Rule.** `buildSortParam` (every Mongo sort goes through it: `find`, `findVersions`, `findGlobalVersions`, `queryDrafts`, `updateMany`, `updateJobs`, `findDistinct`, the relationship-sort aggregation, both join paths) appends `_id` in the direction of the sort's LAST key whenever the built sort has no `_id` yet. So:

| Sort asked                        | Built (before)                           | Built (#130)                                                       |
| --------------------------------- | ---------------------------------------- | ------------------------------------------------------------------ |
| none, timestamps                  | `{ createdAt: -1 }`                      | `{ createdAt: -1, _id: -1 }`                                       |
| `order` (non-unique)              | `{ order: 1, createdAt: -1 }`            | `{ order: 1, createdAt: -1, _id: -1 }`                             |
| `createdAt`                       | `{ createdAt: 1 }`                       | `{ createdAt: 1, _id: 1 }`                                         |
| `slug` (unique)                   | `{ slug: 1 }`                            | `{ slug: 1, _id: 1 }`                                              |
| `id` / `-id` / `['-id', 'order']` | unchanged                                | unchanged (it already holds `_id`, in its own place and direction) |
| `-author.name` (relationship)     | `{ '__author.name': -1, createdAt: -1 }` | `+ _id: -1` (the root document's)                                  |
| drafts `-id` (→ `-parent`)        | `{ parent: -1, createdAt: -1 }`          | `+ _id: -1` (the version's, one per parent under `latest`)         |

`disableFallbackSort: true` turns the `_id` tiebreak off too (it is the adapter's "no secondary sort" switch, for databases where every extra sort key needs its own compound index). Collections without timestamps keep upstream's `-id` fallback and get no second `_id`. The Postgres / SQLite adapters are untouched.

**The join paths.** Both join aggregations (`buildJoinAggregation`: the per-collection `$lookup` of a polymorphic join, its merged `$sortArray`, and a single-collection join's `$sort`) sorted on the built sort's FIRST key only, so join pages tied the same way. They now use the whole built sort (`toMongoSort`), and the polymorphic `$project` keeps every sort key the merged `$sortArray` reads. `resolveJoins` (`useJoinAggregations: false`) already sorted in the database with the whole sort; its in-memory re-sort of a polymorphic join's merged rows now reads the `_id` key as the document's `id` (`transform` has moved it there). Cursor pagination does not exist on this line.

**The default sorts' indexes.** A sort with keys after its first cannot walk a single-field index, so without more the tiebreak would have turned every UNFILTERED default page into a full collection scan. Each default sort now has the compound index it walks (in either direction); the compound REPLACES the single-field `index: true` Payload declares on its first key, since it serves every query that index served (`models/sortIndexes.ts`, applied in `init.ts`):

| Model                                 | Default sort (as built)                                                                                                               | Index (replaces)                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| a collection with timestamps          | `{ createdAt: -1, _id: -1 }` (`find`)                                                                                                 | `{ createdAt: 1, _id: 1 }` (`{ createdAt: 1 }`)                                   |
| every versions collection (+ globals) | `{ updatedAt: -1, createdAt: -1, _id: -1 }` (`findVersions`, `findGlobalVersions`: `-updatedAt` plus upstream's `createdAt` fallback) | `{ updatedAt: 1, createdAt: 1, _id: 1 }` (`{ updatedAt: 1 }`)                     |
| every versions collection (+ globals) | an explicit `createdAt` sort                                                                                                          | `{ createdAt: 1, _id: 1 }` (`{ createdAt: 1 }`)                                   |
| a drafts collection's versions        | `{ 'version.createdAt': -1, createdAt: -1, _id: -1 }` (`queryDrafts`, under `latest: true`)                                           | `{ 'version.createdAt': 1, createdAt: 1, _id: 1 }` (`{ 'version.createdAt': 1 }`) |

Only a plain `index: true` is replaced (Mongoose records Payload's `unique: false` as `{ unique: false }`, which counts as plain); a unique, sparse, directional or typed index on the path, or a path that is not there (`timestamps: false`, a collection whose `createdAt` is its own field without an index), is left alone. With `disableFallbackSort: true` nothing changes: the sorts are single-key again and keep upstream's single-field indexes. A collection's own `updatedAt` keeps its single index (no default sort starts there). **An existing database keeps its old single-field indexes**: Mongoose creates the compounds on start (`autoIndex` / `ensureIndexes`) but never drops an index; the old ones are harmless and can be dropped by hand.

Explain on 20,000 documents (createdAt ties of 60 per millisecond), a 50-row page, standalone MongoDB 8:

| Query                                                                                    | Before (single-field indexes)                                                              | After (compound indexes)                                                                              |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `{}` sorted `{ createdAt: -1 }` (upstream's default)                                     | `LIMIT > FETCH > IXSCAN`, 50 docs                                                          | n/a                                                                                                   |
| `{}` sorted `{ createdAt: -1, _id: -1 }` (#130's default)                                | `SORT > COLLSCAN`, **20,000 docs**                                                         | `LIMIT > FETCH > IXSCAN`, **50 docs, 50 keys**                                                        |
| `{}` sorted `{ updatedAt: -1, createdAt: -1, _id: -1 }` (versions)                       | `SORT > COLLSCAN`, 20,000 docs (upstream's `{ updatedAt: -1, createdAt: -1 }` already was) | `LIMIT > FETCH > IXSCAN`, 50 docs                                                                     |
| `{ latest: true }` sorted `{ 'version.createdAt': -1, createdAt: -1, _id: -1 }` (drafts) | `SORT > FETCH > IXSCAN`, 20,000 docs (upstream's two-key sort already was)                 | `LIMIT > FETCH > IXSCAN`, 50 docs                                                                     |
| `{ store: 3 }` sorted `{ createdAt: -1, _id: -1 }` (1,000 matches)                       | `SORT > FETCH > IXSCAN { store }`, 1,000 docs                                              | `LIMIT > FETCH > IXSCAN`, 50 docs, with `indexes: [{ fields: ['store', 'createdAt', 'id'] }]` (below) |

**`id` in a collection's `indexes`.** `sanitizeCompoundIndexes` (core) accepts `id` when the collection declares no `id` field (a custom ID field is found like any field), so an index can end on the id every sort ends on. db-mongodb maps it to `_id` on the collection and, on the versions collection (`buildVersionCompoundIndexes` hands it over as `version.id`, a path no version document has), to `parent`, the version document's copy of the id. `fields: ['store', 'createdAt', 'id']` builds `{ store: 1, createdAt: 1, _id: 1 }` (versions: `{ 'version.store': 1, 'version.createdAt': 1, parent: 1 }`), and `unique` carries over. A path that is neither a field nor `id` is still refused. The SQL adapters are unchanged: on a collection's table `id` is the `id` column and works as written; on a versions table `version.id` has no column and schema building refuses it, as it refused the whole index before (sanitize threw `Field id was not found`). A drafts list's `{ 'version.createdAt', createdAt, _id }` sort cannot be expressed through a collection index (the versions' own `createdAt` sits between).

**Tests.** `buildSortParam.spec.ts` (unit, 13): upstream's 4 now expect the trailing `_id` (the unique-field case `{ order: 'asc', _id: 'asc' }`); new: the default sort, `createdAt` both directions, the last key's direction (`['-order', 'title']` → `_id: desc` after the `-createdAt` fallback; `['order', 'createdAt']` → `_id: asc`), `id` / `-id` / `['-id', 'order']` untouched, no timestamps (`-id` alone), the drafts `-parent` sort, `disableFallbackSort`, a relationship sort (the `$lookup` stage plus the root `_id`), and `toMongoSort` keeping every key in order. 8 of them fail without the change. `models/sortIndexes.spec.ts` (unit, 6): a timestamped collection gets `{ createdAt: 1, _id: 1 }` in place of `{ createdAt: 1 }` (its `updatedAt` index stays); a drafts collection's versions get the three compounds in place of their single-field indexes; `timestamps: false` and a unique `createdAt` are left alone; `['store', 'createdAt', 'id']` builds `{ store, createdAt, _id }` on the collection and `{ version.store, version.createdAt, parent }` on its versions; a custom `id` field maps to `_id` and keeps `unique`; an unknown path is still refused. `test/sort/int.spec.ts` (int, MongoDB only, 6 new): 30 documents inserted directly with one `createdAt` and one `order`, their `_id`s inserted in a shuffled order so the storage order never matches the `_id` order, walked 7 to a page: the default sort, `-createdAt` / `createdAt`, `order` / `-order` and `id` / `-id` each return every row exactly once in `_id` order; the first three fail without the change; the database holds the compound indexes and none of the replaced single-field ones (collection and versions), and an unfiltered default page's explain is an `IXSCAN` with no `SORT` / `COLLSCAN` reading at most its own 10 rows; these two fail without the indexes. `test/joins/int.spec.ts` (int, MongoDB only, 1 new): 12 tied posts on one category, `relatedPosts` walked 5 to a page sorted on `title`, through the join aggregation and through `resolveJoins`: `_id` order, each once; fails on the upstream join code. #117's count test (`test/joins/int.spec.ts`) now expects `COUNT_SCAN { createdAt: 1, _id: 1 }`: the count still reads 3 keys and 0 documents, through the compound that replaced `{ createdAt: 1 }`. Unit: `db-mongodb` 34 and `payload/src/collections` 14 pass. On a standalone MongoDB 8, with the indexes: `sort` 50, `versions` 129, `joins` (all three files) 91 pass (39 skipped are other adapters). Before the indexes, with the sort change alone: `collections-rest` 143, `folders` 19, `relationships` 60, `database` 163 pass (its 3 failures are the transaction tests, which need a replica set, as before #130). One `relationships` run failed _should sort by multiple properties of a relationship_ once and passed in the 6 runs after (3 alone, 3 in the full suite): the test creates its two directors back to back and needs their `createdAt` to differ, and when both land in the same millisecond its two expectations (`director.createdAt` up, then down) cannot both hold under any tiebreak, upstream's included.

**Consumer (varig).** No API change. Every Mongo list, `find` and join page orders its ties by `_id` (newest first under the default `-createdAt`), so the Files list keeps a folder upload's rows in one order across refreshes and pages. On start its MongoDB builds the compound sort indexes beside the old single-field `createdAt_1` / `updatedAt_1` / `version.createdAt_1` ones, which it may drop by hand. A store-scoped list walks an index only when one ends on `id`: `indexes: [{ fields: ['store', 'createdAt', 'id'] }]` in place of `['store', 'createdAt']`. The `@payloadcms/db-mongodb` and `payload` tarballs changed.

---

### 131. An update's fall-back to the stored document is a deep copy: a field-access refusal never deletes the stored value

**Files:** `packages/payload/src/fields/hooks/beforeChange/cloneDataFromOriginalDoc.ts` (+ `packages/payload/src/fields/hooks/beforeValidate/index.spec.ts`, `test/access-control/getConfig.ts` (the `nested-field-access` collection), `test/access-control/shared.ts`, `test/access-control/int.spec.ts`)

**Why.** When an update's `data` leaves a field out, `beforeValidate` fills it from the stored document (`getFallbackValue` → `cloneDataFromOriginalDoc`) and walks on into that copy as the incoming data, with the stored value beside it as `siblingDoc`. The copy was ONE level deep (an array's rows spread, a group spread), so every object nested below it (a group in an array row, a group in a group) was the SAME object in the data and in the stored document. Field access refuses a value with `delete siblingData[field.name]`, which on a shared object deletes it from the stored document too: the fall-back to the stored value that follows then finds nothing, and the save writes the field away. So an `access.update: () => false` field two levels deep was ERASED by any update that did not send its array, the exact opposite of the lock. Found in varig, where a request write that left `curriculum` out erased every lesson's `image.design` and `customers.cover.design` (varig moved its lock to a `beforeValidate` hook the same day, so it no longer depends on this). The same sharing let a field hook that mutates its sibling data reach the stored document (and with it `previousDoc` in `afterChange`).

**Rule.** `cloneDataFromOriginalDoc` copies the omitted field's stored value at every depth, with the existing `deepCopyObjectSimple` (the JSON copy the update operation already uses for `originalDoc`). A refusal only ever deletes from the incoming data; the stored document is never edited by the traversal. Only an OMITTED field's own value is copied, as before (never the whole document), so a save that sends its fields copies nothing new, and a save that leaves a large array out pays one JSON copy of that array.

**Not changed.** A sent value that field access refuses still falls back to the stored one (it did already: the data's own object was not shared). Create, `overrideAccess`, default values and `isRestoringVersion` are unchanged.

**Tests.** `beforeValidate/index.spec.ts` (unit, 3 new), an array of rows each holding `image` (group) → `design` (group, `access.update: () => false`): an update with `data: {}` keeps both rows' `design` (fails without the change: `template` comes back `undefined`); the stored document is untouched and the fall-back is a new object at every depth (fails without the change); an update that SENDS a refused `design` and omits another row's keeps both stored values (passed before, guards that path). `test/access-control/int.spec.ts` (int, 1 new, collection `nested-field-access`): create two rows with a `design`, `payload.update({ data: { title }, overrideAccess: false })`, then `findByID` reads both `design`s and `state`s back; fails without the change on SQLite. Unit: `payload/src/fields`, `utilities` and `collections` 643 pass. Int on a standalone MongoDB 8: `access-control` 69, `fields` 183, `localization` 151, `hooks` 45, `versions` 129, `collections-rest` 143 pass; on SQLite `access-control` 69 pass.

**Consumer (varig).** No API change. A nested field with `access.update` now keeps its stored value on every update that omits its parent; varig's `design` leaves already do it through their hook. The `payload` tarball changed.

### 132. No `:has()` rule restyles the whole page: the dashboard's grabbing cursor rides a body class, and a row's spacing says `:not(:only-child)`

**Files:** `packages/ui/src/fields/Row/index.scss`, `packages/next/src/views/Dashboard/Default/ModularDashboard/index.scss`, `packages/next/src/views/Dashboard/Default/ModularDashboard/index.client.tsx`

**Why.** Chrome keeps ONE invalidation set for every `:has()` that sits left of a combinator. When a DOM change could affect any `:has()` (an element whose tag, class or attribute appears inside some `:has(…)` is inserted, removed or changed), Chrome walks up from it and, on every `:has()` anchor it meets (`body` included, through any `body:has(…) …` rule on the page), invalidates whatever that one set names. A rule whose subject after the `:has()` is featureless puts EVERY element in that set. Two of Payload's did: `body:has(.drag-overlay) *` (the modular dashboard's grabbing cursor) and `.field-type.row .row__fields:has(> *:nth-child(2)) > *` (a row's field spacing). So in varig an `<svg>`, a snap guide or a tile inserted anywhere restyled the whole admin, about 8,000 elements and 45 to 130 ms a time on the Designer's 80-lesson board, found with a timeline trace with invalidation tracking. Measured on a 9,000-element test page with `body:has(.modal) .b` and `.q:has(svg)`: an inserted `<svg>` restyled 3,001 elements (the `.b`s); add either Payload rule and it restyled all 9,012.

**Rule.**

- **Row.** The children of a row with more than one child are `.row__fields > *:not(:only-child)`: the same elements (a child with an element sibling), the same specificity (0,4,0) and the same place in the cascade as the `&:has(> *:nth-child(2)) > *` it replaces, so the layout is pixel-identical (the mid-break rule still loses to it, as before). The row's own negative margin keeps `&:has(> *:nth-child(2))`: its subject is `.row__fields`, which adds only that class to the set.
- **Dashboard.** `body.modular-dashboard--dragging * { cursor: grabbing }`. The class is set on body by `GrabbingCursor`, a null component rendered INSIDE the `DragOverlay` (beside its content), so it mounts and unmounts with dnd-kit's `.drag-overlay` element: on for the drag and its 100 ms drop animation, off after, exactly the span `body:has(.drag-overlay)` matched (including a drop on itself, where `activeDragId` is left set).

**Not changed.** Every other `:has()` rule (each has a class, attribute or tag subject). varig replaces the dashboard view, so the cursor rule is not reachable there; the row rule is on every Payload `row` field.

**Tests.** No Payload spec covers either rule. Built and checked in the compiled `next/dist/prod/styles.css`, `ui/dist/styles.css` and `ui/dist/fields/Row/index.scss` (no `body:has(.drag-overlay)`, no `:has(…)>*`); varig's gate `src/tests/conventions/has-invalidation.test.js` scans these files as installed and fails on any `:has()` rule with a featureless subject (it failed on both rules against v3.90.2.15 and passes on v3.90.2.16). Visual, in varig on both themes: a row of two text fields (the storefront's Analytics card) and a row of two upload fields (the Brand kit's logos) screenshotted before and after, pixel-identical. Measured in varig (Chrome trace, the Designer's 80-lesson board): the largest style recalculation of a pan, zoom, drag or typing phase went from 8,000 to 8,500 elements (the whole page) to 270 to 1,500, with BlockNote's two such rules rewritten in varig the same day.

**Consumer (varig).** No API change; the `@payloadcms/ui` and `@payloadcms/next` tarballs changed.

### 133. An update of a drafts document is conditional on the version it read (a save landing between its read and its write is never written over)

**Files:** `packages/payload/src/versions/claimLatestVersion.ts` (new), `packages/payload/src/collections/operations/utilities/update.ts`, `packages/payload/src/collections/operations/updateByID.ts`, `packages/payload/src/collections/operations/update.ts`, `packages/payload/src/versions/saveVersion.ts`, `packages/payload/src/versions/updateLatestVersion.ts`, `packages/payload/src/versions/buildCollectionFields.ts`, `packages/payload/src/errors/VersionConflict.ts` (new, exported), `packages/payload/src/database/types.ts`, `packages/db-mongodb/src/updateVersion.ts` (+ `test/versions/update-race.int.spec.ts` (new), `test/versions/int.spec.ts`)

**Why.** An update reads the document's latest version (`getLatestCollectionVersion`), runs its hooks over that copy (an omitted field falls back to it), then writes a new version (or, on autosave, writes the latest version in place). Nothing checked, at the write, that the latest version was still the one it read, and on MongoDB without transactions (varig's) nothing else did either: a save that landed in between was written over and lost, silently. Proven in varig: the AI writer writing one lesson's description (its `beforeValidate` merges the field it sends against its own read, over the `originalDoc` Payload hands it) while the studio added a lesson row; the studio's row vanished, and its next step answered notFound. Every merge a consumer runs inside the update is only as good as the copy it merges over, and that copy could be stale by the whole length of the hooks.

**Rule.**

- **The claim.** `updateDocument` gets `claimReadVersion`. When set (and the collection has drafts and timestamps), right before the first write (the main document's `updateOne` on a publish, else `saveVersion`), `claimLatestVersion` looks at the latest version (`parent`, `latest: true`, newest `updatedAt`): if its `version.updatedAt` is not the read copy's `updatedAt`, a newer version was stored after the read → `VersionClaimLost`, nothing written. Otherwise ONE conditional update of that version's row sets its new `claimedAt` (a hidden date in every drafts versions collection), on the condition `id` + `latest: true` + the same `version.updatedAt` + the same `claimedAt` as seen (`null`): of two writers that read the same version exactly one matches; the other looks again and finds it superseded. A row-level compare-and-set, so it needs no transaction; `updatedAt: null` keeps the claim from moving the row's own timestamp. No latest version at all (a document that predates drafts) → no claim, the write goes ahead as before.
- **The write.** The winner writes as before; `saveVersion` takes the `claim`: a new version supersedes the claimed one (the adapter unsets its `latest`), an in-place update (`updateLatestVersion`: autosave, unpublish) writes only the claimed version and clears its `claimedAt` in the same write (another newest version → a new version instead). Before returning, the claim waits until `Date.now()` is past both timestamps of the version it supersedes, so the adapter (which supersedes only OLDER rows) always supersedes it. A write that throws after its claim releases it (`claimedAt` back to `null`, conditional on still being this claim).
- **A live claim** (another writer between its claim and its write) is waited out (5 → 200 ms backoff): that writer supersedes the version (→ lost) or releases it (→ claimed here). A claim older than `VersionClaimLeaseMs` (15 s) is a dead writer's and is taken over by the same compare-and-set on its value.
- **The re-run.** `updateByIDOperation` runs read → `updateDocument` in a loop: on `VersionClaimLost` it reads the latest version again and re-runs, hooks and all, with the data and the `req.context` (top-level keys) it started with after `beforeOperation`, up to `VersionConflictRetries` (3) more times, then throws `VersionConflict` (an `APIError`, 409) having written nothing. The bulk `update` does the same per document (re-read under the same `where` and access; its documents run in parallel, so `req.context` is not restored there), and claims only when it read the documents' latest versions (a draft or trash update); a bulk publish reads the main documents and writes unconditionally, as before. A request carrying a file (`req.file`) is never re-run (its file was processed for the first read): it fails with `VersionConflict`.
- **`updateVersion({ id, where })`.** The adapter type allows `id` with `where`: that one row, only when it matches (a conditional update; `null` when it does not). db-mongodb now ANDs the two (it used `where` alone when both were given); drizzle already did (`and(eq(id), where)` in `upsertRow`).

**Not changed.** Collections without drafts (no `latest` to claim), globals, `create`, `restoreVersion`, `duplicate`, and the bulk publish write unconditionally, as before. With MongoDB transactions on (a replica set), the claim is part of the update's transaction: a concurrent claim should fail as the database's write conflict (an error, never a silent loss; not tested here, varig runs without transactions), and is not re-run. (#144 re-runs it, covers collections without drafts, and replaces the 3 re-runs with 5 seconds.) SQL adapters get a `claimed_at` column on every drafts versions table (a migration for a SQL consumer; varig is MongoDB).

**Consumer contract.** A hook may run more than once for one save (only when the save lost its read version): a hook that keeps per-save state must keep it in `req.context` (restored per run) or tolerate a second run; side effects of a lost run's hooks are not undone. varig's document-form base stash was the one consumer that consumed state in a hook (`form-base-hooks.ts`): it now marks the stash per run in `req.context`.

**Tests.** `test/versions/update-race.int.spec.ts` (int, 9; a beforeChange hook lands a second save INSIDE the first one's hooks, after its read, before its write): a draft save and the save inside it both land, and the first ran twice; a save with nothing inside runs once and leaves no claim; a publish with a draft save inside publishes both; an autosave over an autosaved version (written in place) keeps both; a bulk draft update re-reads and re-runs; a save superseded on every attempt throws `VersionConflict` (409) after 4 runs, nothing of it written; a re-run starts from the `req.context` the update started with; a live claim is waited out and a stale one (60 s old) taken over at once; a write that fails after its claim gives it back and the next save goes straight through. 7 fail with the claim off (each of the first five loses the inner save's change: `expected undefined to be 'added by B'`). `test/versions/int.spec.ts`: upstream's two _Race conditions_ tests spied `updateVersion` to fail its FIRST call, which is now the claim; they fail only the in-place version write (a call carrying `version`), as they meant. On a standalone MongoDB 8: `versions` 138 (129 + 9), `hooks`, `collections-rest`, `localization` and `access-control` 408 pass; on SQLite `versions` 138 pass. Unit: `payload/src/versions`, `payload/src/collections`, `db-mongodb` 57 pass. In varig (before the release, against v3.90.2.16): its new `src/tests/security/hooks/draft-save-race.test.js` loses the studio's row in both its race cases, as the probe did.

**Consumer (varig).** No API change for a save that does not race. A save that lost its read version is re-run over the fresh draft (its merges against the editor's base included); one that keeps losing answers 409 `VersionConflict`. The `payload` and `@payloadcms/db-mongodb` tarballs changed.

---

### 134. A raw write of a version row bumps its revision, and an update's claim compares it (closes #133's gap)

**Files:** `packages/payload/src/versions/readVersionRev.ts` (new), `packages/payload/src/versions/claimLatestVersion.ts`, `packages/payload/src/versions/getLatestCollectionVersion.ts`, `packages/payload/src/versions/updateLatestVersion.ts`, `packages/payload/src/versions/buildCollectionFields.ts`, `packages/payload/src/collections/operations/utilities/update.ts`, `packages/payload/src/collections/operations/update.ts`, `packages/payload/src/database/types.ts` (+ `test/versions/update-race.int.spec.ts`, 4 more)

**Why.** #133's claim compares the latest version row against the copy the update read by its `version.updatedAt`. A consumer's raw write of that row outside Payload (varig's out-of-band leaf writes: the designs writer, Archive, the AI's record, the lesson-page sweep) changes the version's data on purpose WITHOUT moving any timestamp (a background write is no merchant edit, and the lifecycle's "Edited" counts timestamps), so a save that read the draft before such a write still claimed it and wrote the leaf back from its read.

**Rule.**

- **`rev`.** Every drafts versions collection gets a hidden number field `rev`, the row's revision (absent counts as 0). Payload's in-place version write (`updateLatestVersion`: autosave, unpublish) sets it to the row's revision + 1; a new version row starts without one (its own `version.updatedAt` already tells it apart). A RAW writer (the consumer contract) bumps it in the same atomic update that changes the row (`$inc: { rev: 1 }`, or a `$set` stage of an update pipeline).
- **The read carries it.** `getLatestCollectionVersion` records the revision of the row it read against the data object it returns (`recordReadVersionRev`, a module WeakMap: the row's own fields never enter the data the hooks run over); `updateDocument` hands `readVersionRevOf(docWithLocales)` to the claim. The bulk `update` reads its documents with `queryDrafts`, which returns the versions' data alone, so a bulk draft or trash update reads each document once more through `getLatestCollectionVersion` before its first attempt (the same read its re-run already used).
- **The claim compares it.** `claimLatestVersion({ readRev })`: a latest row whose revision is not the one read → `VersionClaimLost` (the update re-runs over the fresh copy, as for #133); the claim's conditional update also requires the revision as seen (`null` for a row without one), so a raw write landing between the look and the claim fails it, and the next look finds the row changed.
- **A raw writer waits out a live claim** (the consumer contract): its update is conditional on the row not being the latest, or carrying no claim younger than `VersionClaimLeaseMs`; held back, it waits and runs again (its update must be idempotent). So it never lands between a claim and the write the claim guards, whose copy was read before it.

**Not changed.** Globals (no claim, no revision). A new version row carries no revision. Everything else of #133. SQL adapters get a `rev` column on every drafts versions table (a migration for a SQL consumer; varig is MongoDB).

**Tests.** `test/versions/update-race.int.spec.ts` (+4, 13): a raw write that bumps the revision landing inside a draft save survives it (the save runs twice); one that does not bump is NOT seen (the contract: the save runs once and writes its read value back); a raw write inside a bulk draft update survives it (the bulk read carries the revision); a raw write inside an autosave written in place survives it, and the row's revision is +2 after (the raw write's and the in-place write's). 3 of them fail with the revision check off (the description, the re-run, the json lost). `versions` 142 pass on a standalone MongoDB 8 and on SQLite; `hooks`, `collections-rest`, `localization`, `access-control` 408 pass; unit `payload/src/versions`, `payload/src/collections`, `db-mongodb` 57 pass.

**Consumer (varig).** Every raw write of a drafts versions row goes through ONE helper (`writeVersionRows`, `src/lib/version-rows.mjs`): the live-claim condition, the wait, and the `rev` bump in the same update; a conventions test fails a raw versions-row write that does not. The `payload` tarball changed (`@payloadcms/db-mongodb` did not).

### 135. A collection or global can turn off the "Document modified" check: `admin.disableStaleDataCheck`

**Files:** `packages/payload/src/collections/config/types.ts`, `packages/payload/src/globals/config/types.ts`, `packages/payload/src/utilities/getVersionsConfig.ts` (+ `hasStaleDataCheckEnabled.spec.ts`), `packages/payload/src/exports/shared.ts`, `packages/ui/src/views/Edit/index.tsx`, `packages/ui/src/utilities/buildFormState.ts`, `docs/configuration/collections.mdx`, `docs/configuration/globals.mdx` (+ `test/form-state/int.spec.ts`)

**Why.** On the first edit after a load or a save, the edit view sends `checkForStaleData` with the `updatedAt` the form loaded, `buildFormState` compares it with the stored one, and when it moved the view opens _Document modified_ with Reload as the only way out (the typing is lost, the Save cannot be made). The check guards a whole-value save from writing back a document it read before another write. Upstream turns it off only under autosave (the user's own autosaves would trip it), with no way for an entity to say its saves need no guard. varig's based forms (files, offers, products, curations) save only what the editor changed, merged over what is stored, so every server write into an open document (the AI's design landing on a collection ~30 s after it is named, an upload's settle, an import) raised the dialog for nothing. varig turned it off by rewriting the form-state arguments in its admin layout's server-function door (`serverFunctionArgs`, keyed on a list of collection slugs).

**Rule.**

- **`admin.disableStaleDataCheck?: boolean`** on a collection and on a global (default `false`; it reaches the client config like every other `admin` key).
- **`hasStaleDataCheckEnabled(config)`** (`payload/shared`, beside `hasAutosaveEnabled`): on unless autosave is on or the entity opts out; no entity → off.
- **The edit view** sends `checkForStaleData` only when the predicate holds (it replaces the bare `!autosaveEnabled`), so an opted-out entity never makes the request's extra read.
- **`buildFormState` asks the entity's own server config too**: a request asking for the check on an entity that opted out is answered without it (`staleDataState` undefined), whatever client sent it.

**Not changed.** The check itself (`handleStaleDataCheck`), when it runs (the first edit after a load or a save), its modal, and the autosave skip. Document locking (`lockDocuments`) is a separate mechanism and is untouched.

**Tests.** `hasStaleDataCheckEnabled.spec.ts` (unit, 4): on by default and with drafts; off when opted out, with or without drafts; off under autosave; off for no entity. `test/form-state/int.spec.ts` (+1): a post written between the form's load and its first edit answers `isStale: true`; the same request with `admin.disableStaleDataCheck` set on the collection answers no stale state and still builds the form state (fails without the server gate). Passes on SQLite.

**Consumer (varig).** `admin: { disableStaleDataCheck: true }` on files, offers, products and curations (the collections whose document form carries its base); `src/lib/admin/stale-data-check.ts`, its wiring in `src/app/(payload)/admin/layout.tsx` and `FormBaseCollections` are deleted, and the layout's server-function door is back to Payload's generated one.

### 136. A null group (or named tab) is an absent one in every field-hook phase (a leaf read never meets `null`)

**Files:** `packages/payload/src/fields/hooks/afterRead/promise.ts`, `packages/payload/src/fields/hooks/beforeValidate/promise.ts`, `packages/payload/src/fields/hooks/beforeChange/promise.ts`, `packages/payload/src/fields/hooks/beforeDuplicate/promise.ts` (+ `fields/hooks/nullGroup/nullGroup.spec.ts`)

**Why.** A read fills an UNDEFINED group with `{}` before it walks the group's fields, but a NULL one passed through: the sanitize step tested `=== 'undefined'` and the walk's guard `typeof x !== 'object'`, which `null` passes. The walk then read the group's first leaf off `null` and threw (`Cannot read properties of null (reading 'state')`). A stored group is `null` after a raw write or an older shape; in varig a product whose image groups were `null` answered its storefront page with a 500. Named tabs already treated the two alike on the read side. The write phases had the same guard (`beforeValidate`, `beforeChange` for groups and named tabs, `beforeDuplicate` for groups and tabs), so a save carrying `{ group: null }`, or a stored `null` reaching them as the original doc, threw the same way.

**Rule.** Wherever a field-hook phase fills a missing group or named tab with `{}`, `null` counts as missing (`typeof x !== 'object' || x === null`; the read's sanitize step `=== 'undefined' || === null`). The leaves then read an empty object, and the document reads (and saves) with an empty group, the same as one never written.

**Not changed.** Arrays, blocks, localized groups' per-locale objects (already `|| {}`), `afterChange` (already `|| {}`), and an undefined group (filled as before).

**Tests.** `nullGroup.spec.ts` (unit, 4): `afterRead` of a doc whose group and named tab are `null`, and of a group holding a `null` group; `beforeValidate` and `beforeChange` of data and a stored doc whose group and named tab are `null`. All 4 fail without the fix (`Cannot read properties of null (reading 'state')` / `'note'`). Unit `packages/payload` 1,020 pass.

**Consumer (varig).** `ImageGroupHooks` (an afterRead hook turning a `null` image group into `{}` on the nine image groups) is deleted; `src/tests/security/null-image-group-read.test.js` (real Payload, raw-written `null` groups, read by id and in a list) passes on this fix alone.

### 137. A local request handed the request's headers speaks the request's language (`createLocalReq`)

**Files:** `packages/payload/src/utilities/createLocalReq.ts` (+ `createLocalReq.spec.ts`)

**Why.** A local API call made inside a server action passes `req: { headers }` so its access functions see the request (varig's store in the path). `createLocalReq` kept a given `req.i18n` but never read the language from the headers: without one it was the config's fallback, English. Every message such a call produced (field validation, `ValidationError`'s sentence, a hook's `req.t(...)`) answered in English to a Portuguese admin; a REST request with the same cookie answered in Portuguese, because `createPayloadRequest` resolves it.

**Rule.** With no `req.i18n`, `createLocalReq` resolves the language from `req.headers` exactly as `createPayloadRequest` does: `getRequestLanguage` over the language cookie (`<cookiePrefix>-lng`), else Accept-Language, through `i18n.resolveLanguage` when the config has one, else the fallback. Headers are duck-typed (`.get`), so Next's sealed `headers()` passes. No headers, or none naming a supported language: the fallback, as before. A given `req.i18n` still wins.

**Not changed.** `req.locale` / `fallbackLocale` (content localization), the REST path, and a local call with no request at all.

**Tests.** `createLocalReq.spec.ts` (+6): no headers → fallback; Accept-Language `pt-BR` → `pt` and `req.t` answers in Portuguese; the cookie beats Accept-Language; the config's `resolveLanguage` is asked; a given i18n is kept; an unsupported language falls back. 3 fail without the fix.

**Consumer (varig).** `requestWithLanguage` (`src/lib/admin/request-language.server.ts`, the publish paths' own language resolution) is deleted and its five call sites pass `req: { headers }` again; `src/tests/security/actions/save-preflight.actions.test.js` proves a pt-BR admin's field-validation refusal on the Save pre-flight (no publish path) comes back in Portuguese.

### 138. The medium button stays 32px tall on a phone

**Files:** `packages/ui/src/elements/Button/index.scss` (+ `index.spec.ts`)

**Why.** Payload's `.btn--size-medium` takes its whole height from `--base`: 0.2 x base of padding each side, a 1.1 x base line height and a 1px border each side, which is 32px at the admin's 13px root. `--base` is rem-based and mid-break sets the root to 12px, so on a phone the medium button (Publish changes, Save, Save draft, Create new) drew 29.7px beside varig's 32px controls in the same document header (the admin bench's row-height check, 2026-12-12).

**Rule.** The medium size's block padding is `max(calc(var(--base) * 0.2), calc((32px - 2px - var(--btn-line-height)) / 2))` on both sides: never less than upstream's, and enough to make the border box 32px where the root shrinks. Padding, not `min-height`, because an `a.btn` (Create new is a medium link) is inline-block and would sit its words at the top of a taller box; padding keeps them centred in a `<button>` and an `<a>` alike.

**Not changed.** The desktop height (already 32px: the two terms are equal at the 13px root), the inline padding, the icon size, and the small, xsmall and large sizes.

**Tests.** `packages/ui/src/elements/Button/index.spec.ts` (unit, 3; the #124 pattern: compiles the real stylesheet and works out the medium button's border box): 32px at the 13px root, 32px at the 12px root (fails without the fix: 29.69px), and at a 16px root the padding is upstream's 0.2 x base. Measured in varig at 390 and 1440 (Playwright, the product page's Publish changes): 32px at both.

**Consumer (varig).** No API change; the `@payloadcms/ui` tarball changed.

### 139. The nav decides open or closed before it marks itself hydrated (no open-column flash below 1440px; fixes #108)

**Files:** `packages/ui/src/elements/Nav/context.tsx`, `packages/ui/src/utilities/adminBreakpoints.ts` (new), `packages/ui/src/providers/Root/index.tsx` (+ `elements/Nav/context.spec.ts`)

**Why.** #108's rule rests on "below the breakpoint the client ALWAYS closes the nav on hydration", but it closed it one commit too late. `NavProvider` read the breakpoints from `useWindowInfo()`, and faceless-ui's `WindowInfoProvider` starts with `breakpoints: {}` and measures them in a passive effect, so on the hydration commit `l`, `m` and `s` were all `undefined`. The provider's effect (a child's, so it ran before window-info's measurement) saw no break, kept the server's state (the stored `nav` preference, open by default) and set `hydrated`; the hydrated + open frame drew the full nav column, then the measured break closed it ~20-40 ms later. In varig at 1440px (stored open) the content column went 64 → 275 → 64px on a full load of the products list: two shifts of 0.14, a CLS of 0.28 on every such load (0.31 in the bench's pass 18). Nothing on screen showed it for long enough to see; the bench's layout-shift watch caught it.

**Rule.** The provider decides its first client state in a layout effect, before the first client paint: it reads the same media queries the window-info provider is given (`adminBreakpoints`, now one constant both read) with `window.matchMedia`, closes the nav when `l`, `m` or `s` matches, and only then sets `hydrated` (and starts the 100 ms timer for `shouldAnimate`). A layout effect's state updates commit synchronously, so the first hydrated frame is already the right one. Above the large break nothing changes: the server's state (the stored preference) stands, and the async preference read still runs when `l` measures `false`.

**Not changed.** The resize rule (a measured break still closes the nav, in its own effect, now without touching `hydrated`), the phone's close-on-navigate, the overscroll lock, the preference semantics (stored only above 1440px, `useNavToggle` / #105), the scss (#106-#108), `useWindowInfo`'s values. `RootProvider` passes the same four queries as before, now from `adminBreakpoints` (a module constant instead of an object literal rebuilt every render).

**Tests.** `packages/ui/src/elements/Nav/context.spec.ts` (unit, 5, jsdom; the real `WindowInfoProvider` with `adminBreakpoints` and a `matchMedia` stubbed to a width; every committed `{ hydrated, navOpen }` recorded): at 1440px with the server's state open, no commit is hydrated and open and the last is closed; at 1024px the first hydrated commit is closed; at 390px the same; at 1600px a stored open stays open and a stored closed stays closed. The three at or below 1440px fail without the fix (a `{ hydrated: true, navOpen: true }` commit). Unit `packages/ui` 294 pass.

**Consumer (varig).** No API change; the `@payloadcms/ui` tarball changed. `e2e/nav-first-paint.e2e.mjs` measures it in the browser: CLS of a full load at 1440px (the admin home and the products list, stored open and stored closed), 1600px with either preference, 1024px, and a phone's closed nav and drawer, both themes.

---

### 140. The template's wrap is the page's one `<main>` (every admin page has a main landmark)

**Files:** `packages/next/src/templates/Default/index.tsx`, `packages/ui/src/views/Edit/index.tsx`, `packages/next/src/views/Version/Default/index.tsx`, `packages/next/src/views/Versions/index.tsx`

**Why.** Only three of Payload's own views drew a `<main>` (the document edit view, a version and the versions list), so every other admin page, a custom view, a list, the dashboard, had no main landmark at all. varig's stories bench ran axe on every step (UI pass 15, 2026-12-13): `landmark-one-main` on 140 of the admin's views and `region` ("content not contained by landmarks") on 178, 4,002 nodes, every one of them content inside `.template-default__wrap`. And the edit view's `<main>` also rendered inside a document drawer, a dialog over a page.

**Rule.** The Default template's `.template-default__wrap` is a `<main>` (it holds the app header and the view: everything that is the page's own content; the nav stays outside it, its own landmark). The three views' own `<main>` is a `<div>` with the same class, so a page has exactly one main, and a drawer's document none.

**Not changed.** Every class name and every style (the scss selects classes only), the Minimal template, the nav, the header's markup.

**Tests.** None in the fork (a server template); the check is varig's stories bench with `--a11y`.

**Consumer (varig).** No API change; the `@payloadcms/next` and `@payloadcms/ui` tarballs changed. A varig rule that selects `main.collection-edit` would now match nothing (none did; one comment in `document-dialog.css` named it).

### 141. A draft save that changes nothing writes no version

**Files:** `packages/payload/src/versions/isUnchangedDraft.ts` (new, + `.spec.ts`), `packages/payload/src/collections/operations/utilities/update.ts` (+ `test/versions/noop-draft.int.spec.ts` (new))

**Why.** Every draft save (Save draft, an autosave, a Local API `update` with `draft: true`, the bulk `update`) wrote a version row, even when the data it carried was the data already stored. A draft version newer than the published one is how every reader says "unpublished changes" (Payload's own Status, varig's `Published · Edited`), so a merchant who only OPENED a published document, in a form that sends its values back on load (an editor that normalises its value, a settings card that saves on mount), left it reading as edited with nothing to publish. varig guarded six of its own save actions against it (a merge equal to the stored value returns before `payload.update`, 2026-12-13, `263c5fbe3`); every other door (Payload's document forms and autosave, every other action) still wrote.

**Rule.** In `updateDocument`, after the claim (#133/#134) has confirmed that the copy the update read IS the latest version row at the revision read, a draft save whose version data equals that copy writes nothing: no version row, no main-document write, no `enforceMaxVersions`; the claim is released. It applies only when ALL hold: the update claimed a version (drafts + timestamps, a latest version exists), it saves a draft (`isSavingDraft`), it carries no file, takes no locale snapshot (`publishSpecificLocale` / localized-status single-locale publish) and is not an unpublish.

- **The equality** (`isUnchangedDraft`): the version data the save would write against the stored latest version's data, deep, key-order blind. The top-level `id`, `_id`, `createdAt`, `updatedAt` are bookkeeping and left out. The top-level `_status` is left out only when the save's is `'draft'` and the stored one is the string `'draft'` or `'published'`: a draft equal to the published version has nothing to publish, so not writing it is exactly the state "published, nothing pending". A localized `_status` (an object) is compared whole, and a stored document without one (it predates drafts) is a change. Everything else is strict: a key holding `undefined` is a missing key (neither is stored), and so is an empty object or one holding only empty objects (a group with no value: SQLite has no storage for one and reads a block's empty localized group back as `{}`, MongoDB never stores it; found by the SQLite run; narrowed by #142 to the containers the schema owns, never inside a `json` / `richText` value), `null` is a value (a missing key is not `null`), a `Date` equals the ISO string of its instant, an ObjectId its hex string, array order counts. Any doubt answers "changed", and the save writes as before.
- **Publishing is never skipped.** A publish (`_status: 'published'`, or `draft` off) always writes the main document and a published version, so publishing an unchanged draft still flips the document, and re-publishing an unchanged published one still writes, as before. An unpublish always writes.
- **Autosave.** An autosave of unchanged data writes nothing, whether the latest version is the published one (no autosave row is started) or an autosaved one (it is not updated in place: not even its `updatedAt` moves). An autosave that changes a value writes exactly as before (a new autosaved version, then in place).
- **The answer and the hooks.** The update still runs every hook. Its result, and the `doc` every afterRead / afterChange hook sees, is the document as the save would have written it, its `_status` the save's (`'draft'`), so a hook keyed on the status sees what it saw before #141 (a hook that acts on `doc._status === 'published'` does not fire on a skipped draft save); its `createdAt` / `updatedAt` are the stored version's, since nothing was stamped (the edit view's stale-data check keys on the answer's `updatedAt`).

**Not changed.** Globals (`globals/operations/update.ts` has no claim, so nothing confirms its read copy is the latest; it writes as before). `create`, `restoreVersion`, `duplicate`. Collections without drafts. A save that changes anything, at any depth. The admin client's version counters are optimistic as before: a Save draft or an autosave that the server skips still bumps `unpublishedVersionCount` until the next form-state load or reload (Save draft is disabled on an unmodified form, so this needs an edit typed and undone before the autosave; a Publish click then publishes the unchanged document, harmless).

**Tests.** Unit `packages/payload/src/versions/isUnchangedDraft.spec.ts` (10): bookkeeping and a draft over the published version ignored, draft over draft, a missing or localized status compared, a changed value at every depth (relation, locale, group, block row, an emptied array, a new key, `deletedAt`), a dropped stored key, key order, `undefined` vs `null`, an empty object as missing (never as `null`), array order, `Date` and ObjectId scalars, values of different kinds. Int `test/versions/noop-draft.int.spec.ts` (11): a draft save of a published document's own value writes no version (the latest stays the published row, its timestamps unmoved, the claim released, the answer `_status: 'draft'` with the stored `updatedAt`, the document still reads published); the whole document as read back (every field, every locale) saved as a draft writes none; a change writes one and the same save again none; putting back the published value over a draft writes one (it differs from the latest); a block row changed deep inside writes one; a publish of an unchanged draft still publishes (main `_status` flips); a re-publish still writes; an unpublish still unpublishes; an autosave of unchanged data writes nothing over the published version and over an autosaved one (its timestamps unmoved), and a change still updates in place; a bulk draft update that changes nothing writes none; a skipped write still runs afterChange with the save's `_status`. 5 of them fail with the skip off. `versions` (incl. `update-race`, #133/#134) on a standalone MongoDB 8 and on SQLite: see the release notes of v3.90.2.24.

**Consumer (varig).** No API change. A draft save of unchanged data (any door: the document forms, autosave, a server action's `payload.update({ draft: true })`) no longer writes a version, so an opened-and-left published document stays `Published`. varig's six app-level guards are kept (they also skip the hooks' side effects, which #141 still runs, and their `sameValue` is looser than this equality). A varig test that relies on an unchanged draft save writing a version (to make a document read `Published · Edited`) must now change a value. The `payload` tarball changed.

---

### 142. An empty object inside a `json` or `richText` value is data (fixes #141)

**Files:** `packages/payload/src/versions/isUnchangedDraft.ts`, `packages/payload/src/collections/operations/utilities/update.ts` (+ `isUnchangedDraft.spec.ts`, `test/versions/noop-draft.int.spec.ts`)

**Why.** #141's equality took an empty object, or one holding only empty objects, as a missing key EVERYWHERE, so a draft save whose only change was a `json` value made of empty objects was skipped and never stored. Found by varig (2026-12-13): its course design is a `json` field inside the `designs` group, and a merchant's design with no overrides yet is `{ overrides: {} }`. Written over a group that held nothing (`designs: {}`), the save was equal to the stored version, wrote nothing, and the design (which marks the course as the merchant's own) was lost; varig's `designed-images-triggers` security test went red.

**Rule.** The equality walks the collection's fields (`isUnchangedDraft({ incoming, stored, schema })`, `schema` = `{ fields: collectionConfig.flattenedFields, blocks: payload.blocks, localized: Boolean(config.localization) }`). The container rule (an empty object is a missing key) holds only where the SCHEMA owns the shape: the document, a group, a named tab, an array or block row (a block found by its slug in `payload.blocks` first, then the field's own `blocks` / `blockReferences`, as the field hooks find it), a localized field's map of locales. Inside a `json` or `richText` value the shape is the data's own and stored as written, so an empty object is a value (`{}` is not missing, `{ a: {} }` is not `{}`); a key holding `undefined` is still a missing key there (it is never stored). A key no field names, a row whose block is not found, and a call without `schema` keep #141's rule. Any doubt still answers "changed".

**Tests.** Unit `isUnchangedDraft.spec.ts` (+5, 15): a json value of empty objects over no value (top level, in a group, nested), richText, the same json value unchanged key order aside, `undefined` in json as missing; an empty group, a group of empty groups, an empty locale still missing; a localized json per locale; json in an array row and in a `blockReferences` row; no schema keeps the old rule. Int `test/versions/noop-draft.int.spec.ts` (+1, 12): `json: { overrides: {} }` saved as a draft over a published document with no json writes a version and reads back, the same save again writes none (fails with the schema left out). `versions` 154 pass on MongoDB 8 and on SQLite; localization / hooks / collections-rest / access-control 408 pass.

**Consumer (varig).** No API change. A draft save that writes a json value of empty objects over nothing is stored again (the course design `{ overrides: {} }`). The `payload` tarball changed.

---

### 143. A Form that is not a `<form>` takes no submit handler

**Files:** `packages/ui/src/forms/Form/index.tsx`, `packages/ui/src/forms/Form/formElementProps.ts` (new) (+ `formElementProps.spec.ts`)

**Why.** `Form`'s `el` prop renders it as another element (a `div` for a sub-form, or a page that draws its own `<form>`s inside it), but upstream still handed that element the form's `onSubmit` (and `action`, `method`, `noValidate`). React's `submit` event bubbles, so a real `<form>` nested in a `div` Form submitted INTO the Payload Form: its `submit()` validated every field again and rebuilt the form state, which wiped an error the page had just put on a field. Found by varig (2026-12-14): Create storefront (`/admin/new`) draws each step as its own `<form>` inside a `Form el="div"` that holds the Business rows; an invalid CPF's refusal was shown for one frame and gone.

**Rule.** `formElementProps({ action, el, method, onSubmit })` gives the element `action` (a function action never reaches the DOM, as before), `method`, `noValidate` and `onSubmit` only when it is a `<form>` (`el` unset or `'form'`); any other `el` gets none of them. A `div` Form is submitted only by calling `submit()` (the context's, as every save button does). `ref`, `className` and `data-form-ready` are unchanged.

**Not changed.** A `<form>` Form (every document view, drawer, login, the list's bulk forms): identical attributes and handler. Implicit submission (Enter in an input) inside a `div` Form never reached the `div`'s handler anyway (the browser submits the input's form owner, an ancestor `<form>`), so a sub-form inside a document form (lexical's block and inline-block drawers, `el="div"`) behaves as before; only a submit bubbling up from a `<form>` nested INSIDE the `div` no longer reaches the Payload Form.

**Tests.** Unit `packages/ui/src/forms/Form/formElementProps.spec.ts` (5): a `<form>` (no `el`, and `el="form"`) gets the handler, `method`, `noValidate` and a string `action`; a function `action` is never handed to the element; `el="div"` and any other element get none of them.

**Consumer (varig).** No API change. Create storefront's own guard (each step's submit stops at its own `<form>`, `stopAtThisForm`) stays as a second guard. The `@payloadcms/ui` tarball changed.

---

### 144. Two saves of one document at the same moment both stay (an update runs again after another writer got in first)

**Files:** `packages/payload/src/collections/operations/updateByID.ts`, `packages/payload/src/collections/operations/update.ts`, `packages/payload/src/collections/operations/utilities/update.ts`, `packages/payload/src/collections/operations/utilities/saveRetry.ts` (new), `packages/payload/src/utilities/isConfirmedAbort.ts` (new), `packages/payload/src/errors/VersionConflict.ts`, `packages/payload/src/versions/enforceMaxVersions.ts`, `packages/ui/src/forms/Form/index.tsx`, `packages/ui/src/forms/Form/submitFailureMessage.ts` (+ specs, `test/versions/same-moment-saves.int.spec.ts` (new), `test/versions/update-race.int.spec.ts`)

**Why.** #133 closed the gap between an update's read and its write for drafts documents on a database without transactions. Two gaps were left. On a MongoDB replica set the database itself refuses the second of two writers (112, WriteConflict), before #133's claim can see anything, and nobody asked again: the second save failed with a 500, for every collection. Without transactions, a document without drafts had no check at all: the second save wrote every field as it had read it, and the first one's change was lost, silently.

**Rule.**

- **Refused by the database.** `updateByIDOperation` opened the transaction itself and MongoDB answers a confirmed abort (`isConfirmedAbort`: a `MongoServerError` 112 or 251 with `TransientTransactionError` and without `UnknownTransactionCommitResult`, read from the error's own marks). The transaction is rolled back, a new one opened, and the update runs again from its read, with the data and the `req.context` it started with after `beforeOperation`.
- **A lost claim (#133) rolls back too**, when the update owns the transaction: nothing a lost run's hooks wrote through `req` may stay.
- **Only before its own write is done** (`updateDocument`'s `onWritten`, called after the document and its version are written). A refusal in the hooks after it, or at the commit, is passed on as before: those hooks may have reached something outside the database, and a commit without an answer may have been written.
- **Inside another operation's transaction** the refusal goes up unchanged, and the operation that owns the transaction runs again as a whole. A caller that opened the transaction itself gets the raw error.
- **No transaction in force, no drafts** (a standalone MongoDB, `disableTransaction`, SQLite by default): the document is written only while its `updatedAt` is the one read (`db.updateOne({ where: id + updatedAt })`). Otherwise the update runs again like a lost claim. The new `updatedAt` always differs from the read one, also within one millisecond. A document or collection without `updatedAt` is written unconditionally, as before.
- **For 5 seconds** (`SaveRetryMs`), counted from the first refusal, with short random waits (up to 250 ms), instead of #133's 3 re-runs at once. This holds for drafts documents too. Then `VersionConflict` (409), nothing written. Its message is the existing `error:couldNotSave` in the request's language (it was an English sentence of its own).
- **An update with a file is never run again**: one that carries `req.file`, and now also one that crops or resizes the stored file (`filesToUpload` is not empty). It answers `VersionConflict` at once.
- **The bulk `update`.** Its documents share one transaction, so a refusal undoes them all: all run again from the query, but only while the own write of none is done. With `bulkOperationsSingleTransaction` each document fails alone, as before. A lost claim, or a lost `updatedAt`, still re-runs one document.
- **The Form keeps Save working** after a 409 or a 5xx (`canSubmitAgainUnchanged`): the form was marked unmodified as soon as any answer arrived and marked modified again only for a draft save, so after "Couldn't save" the Save button of a document without drafts was disabled although nothing was saved.
- `enforceMaxVersions` no longer swallows a confirmed abort: the save would have gone on in a dead transaction.

**Not changed.** `create`, `delete`, `duplicate`, `restoreVersion`, globals. A bulk publish of a drafts collection without transactions writes unconditionally, as before (#133). SQL adapters' own serialization errors are not recognised. A raw write that moves neither `updatedAt` nor #134's `rev` is still not noticed without transactions; with them the database notices it.

**Consumer contract** (extends #133's to every collection). Hooks before the write may run more than once for one save. Per-save state belongs in `req.context`; an effect outside the database is not undone. What a `beforeOperation` hook wrote through `req` is rolled back with a refused run and is not written again (the re-run starts after it). Access functions are not called again; the filter they answered is applied to each read.

**Tests.** Unit: `isConfirmedAbort.spec.ts` (4), `saveRetry.spec.ts` (2), `submitFailureMessage.spec.ts` (+9). Int `test/versions/same-moment-saves.int.spec.ts` (13): a save landing inside another, both kept; ten pairs sent together, with and without drafts; what a lost run wrote through `req` is gone; a nested save's refusal re-runs the outer one; a caller's own transaction gets the raw refusal after one run; a refusal after the own write and an unknown commit are never re-run; a file save runs once; the 5 seconds, and the next save works; the bulk update. Against #143 8 of the 13 fail on a replica set and 5 on a standalone server. `update-race.int.spec.ts`: a save superseded every time now runs for 5 seconds, and a raw write without a `rev` bump is noticed on a replica set. Totals: `versions` 167 on a one-member replica set, on a standalone MongoDB 8 and on SQLite; with `hooks`, `collections-rest`, `localization`, `access-control`, `auth`, `database`, `queues`, `uploads`, `trash`, `locked-documents`, `fields`, `lexical` and `folders` 1,535 pass on the replica set (one upload test asks `http://192.168.1.1` and fails where a router answers there) and 1,530 on the standalone server (that one, three transaction tests that need a replica set, and two that number the files an earlier run left on disk).

**Consumer (varig).** No API change. A caller that retried `payload.update` on a confirmed abort no longer sees one, unless it opened the transaction itself. `VersionConflictRetries` is gone (it was not exported from the package). The `payload` and `@payloadcms/ui` tarballs changed.

---

### 145. One error message per form, however many submits fail

**Files:** `packages/ui/src/forms/Form/submitErrorToasts.ts` (new), `packages/ui/src/forms/Form/index.tsx` (+ spec)

**Why.** Every failed submit added a new red toast. When autosave failed several times in a row (the connection is gone), the same "Couldn't save" stood several times on top of itself.

**Rule.** The error toasts of one Form have fixed ids (`form-submit-error-<useId>-<n>`), so a failed submit's message takes the place of the one before, with the newest reason. Several errors of ONE submit still stand together; what the submit before showed more of goes at the next failure. A submit with a "Submitting..." toast uses the same first id, so its loading, success or error message replaces a standing error. Each Form has its own.

**Not changed.** The sentences (#94, #97, #99), success toasts, an upload's progress toast, `handleResponse`'s arguments, toasts raised outside the Form.

**Tests.** Unit `submitErrorToasts.spec.ts` (4): five failures show one message; the last reason wins; several errors of one submit; two forms.

**Consumer (varig).** No API change. Only the `@payloadcms/ui` tarball changed.

---

### 146. A save's answer never overwrites what was changed after it was sent

**Files:** `packages/ui/src/forms/Form/mergeServerFormState.ts`, `packages/ui/src/forms/Form/fieldReducer.ts`, `packages/ui/src/forms/Form/index.tsx`, `packages/ui/src/forms/Form/types.ts` (+ `lateAnswer.spec.ts`)

**Why.** An autosave's answer takes the server's value for every field that is not `isModified`, and `UPDATE` removes that mark from every other field. So of two fields changed while a save was on its way, only the last one was protected. A control that writes two fields at once (a rule's count and its audience) taken away and added again within one save lost the first of the two: the answer to the removal emptied it, and the next autosave stored that.

**Rule.** The Form remembers the fields a submit was sent with (`sentState`) and hands them along with the answer. With `acceptValues.overrideLocalChanges: false` a value is taken only while the field is not `isModified`, as before, AND still holds the value the save was sent with (`dequal`, so json is compared by its content).

**Not changed.** `isModified` itself: the field somebody is typing in never takes what a hook made of it. A manual save (`acceptValues: true`) is answered in full. The rows of arrays and blocks (matched by id). The onChange request, which takes no values.

**Tests.** Unit `lateAnswer.spec.ts` (7): two fields changed after the save; one field changed twice, then another; a hook's value of a field nobody touched; the field typed in; json; rows added after the save; a manual save. Without it 4 fail.

**Consumer (varig).** No API change. Only the `@payloadcms/ui` tarball changed.

---

## Summary

Recounted 2026-06-22: 62 entry headers across the catalog. Note `#46` is used **twice** (two unrelated changes — "List Status Cell Shows Changed" and "`payload.validate()` Dry-Run"), and `#2` is **DROPPED** (absorbed upstream in v3.85.0). That leaves **62 active changes**. Category counts below are a best-effort classification — several entries straddle fix/feature (a behavior correction that also adds a prop), so treat the split as indicative, not exact. _(Updated 2026-06-29: +#69 → 63 active. Updated 2026-07-02: +#70 → 64 active. Updated 2026-07-23: +#71 → 65 active. Updated 2026-07-24: +#72 → 66 active. Updated 2026-08-01: +#73 → 67 active. Updated 2026-08-24: +#74 and +#75 → 69 active. Updated 2026-08-31: +#76 → 70 active. Updated 2026-08-31: +#77 → 71 active. Updated 2026-09-01: +#78 → 72 active. Updated 2026-09-05: +#80 → 72 active per the table recount; #79 cut and reverted the same day, number retired. Updated 2026-09-06: +#81 → 73 active. Updated 2026-09-07: +#82 → 74 active. Updated 2026-09-13: +#86 → 78 active, revising #81. Updated 2026-09-16: +#87 → 79 active. Updated 2026-09-19: +#88, +#89 and +#90 → 82 active. Updated 2026-09-23: +#91, +#92, +#93 and +#94 → 86 active. Updated 2026-09-24: +#95 (fixes #93), +#96 (revises #92) and +#97 → 89 active. Updated 2026-09-24: +#98 (revises #97 and #90) → 90 active. Updated 2026-09-24: +#99 (revises #97 and #98) → 91 active. Updated 2026-09-24: +#100 (revises #98, #99 and #90) → 92 active. Updated 2026-09-26: +#101 and +#102 → 94 active. Updated 2026-09-28: +#103 (fixes #66) → 95 active. Updated 2026-09-30: +#104 → 96 active. Updated 2026-10-01: +#105 and +#106 → 98 active; +#107 (revises #105, #106) → 99 active. Updated 2026-10-02: +#108 (fixes #106), +#109 and +#110 (extends #78) → 102 active. Updated 2026-10-02: +#111 (re-homes #101's guard for app-rendered drawers) → 103 active. Updated 2026-10-02: #112 is the upstream sync to v3.90.2 (a sync log row, not a behaviour; #111 cherry-picked onto this line) → 103 active. Updated 2026-10-02: +#113 (revises upstream 3.90's filterOptions access) → 104 active. Updated 2026-10-02: +#114 (graphql 17) and +#115 (monaco from the installed package) → 106 active. Updated 2026-10-02: +#116 (backport of upstream v4 #18445) → 107 active. +#117 (backport of upstream v4 #18443) → 108 active. +#118 (backport of upstream v4 #17934) → 109 active. +#119 (backport of upstream v4 #17748) → 110 active. Updated 2026-10-03: +#120 → 111 active. Updated 2026-10-03: +#121 (drawer `initialTab`), +#122 (bare group phone gutter, fixes #66) and +#123 (autosave marks its draft version first) → 114 active. Updated 2026-10-06: +#124 (the header breadcrumb scrolls in its own band) → 115 active. Updated 2026-10-13: +#125 (a delete's afterDelete hooks run even when the read-back throws) → 116 active. Updated 2026-10-18: +#126 (an SVG / XML client upload is read whole before its safety check) → 117 active. Updated 2026-10-21: +#127 (a delete whose row another writer removed first answers NotFound, fixes #125) → 118 active. Updated 2026-10-21: +#128 (a batched bulk delete hooks and reports only the rows it removed, `deleteMany({ returnIDs })`, closes #127's gap) → 119 active. Updated 2026-10-22: +#129 (an edit drawer on a drafted collection defaults to `'createEdit'`, extends #61) → 120 active. Updated 2026-11-18: +#130 (MongoDB ends every sort on `_id`, both join paths included, with the compound indexes the default sorts walk and `id` in a collection's `indexes`) → 121 active. Updated 2026-11-26: +#131 (an update's fall-back to the stored document is a deep copy, so a field-access refusal never deletes the stored value) → 122 active Updated 2026-11-27: +#132 (no `:has()` rule restyles the whole page: the dashboard's grabbing cursor on a body class, a row's spacing on `:not(:only-child)`) → 123 active. Updated 2026-12-07: +#133 (an update of a drafts document is conditional on the version it read, and re-runs over a newer one) → 124 active. Updated 2026-12-07: +#134 (a raw write of a version row bumps its revision, and the claim compares it; closes #133's gap) → 125 active. Updated 2026-12-08: +#135 (a collection or global can turn off the "Document modified" check, `admin.disableStaleDataCheck`) → 126 active Updated 2026-12-11: +#136 (a null group or named tab is an absent one in every field-hook phase) and +#137 (a local request handed the request's headers speaks its language) → 128 active. Updated 2026-12-12: +#138 (the medium button stays 32px tall on a phone) → 129 active. Updated 2026-12-12: +#139 (the nav decides open or closed before it marks itself hydrated, fixes #108) → 130 active. Updated 2026-12-13: +#140 (the template's wrap is the page's one `<main>`) → 131 active. Updated 2026-12-13: +#141 (a draft save that changes nothing writes no version) → 132 active. Updated 2026-12-13: +#142 (an empty object inside a `json` or `richText` value is data, fixes #141) → 133 active. Updated 2026-12-14: +#143 (a Form that is not a `<form>` takes no submit handler) → 134 active. Updated 2026-12-26: +#144 (two saves of one document at the same moment both stay) → 135 active. Updated 2026-12-26: +#145 (one error message per form, however many submits fail) → 136 active. Updated 2026-12-27: +#146 (a save's answer never overwrites what was changed after it was sent) → 137 active.)_

| Category           | Count  |
| ------------------ | ------ |
| Bug Fixes          | 21     |
| Features           | 56     |
| Documentation      | 1      |
| Dropped (absorbed) | 1      |
| **Total active**   | **78** |
