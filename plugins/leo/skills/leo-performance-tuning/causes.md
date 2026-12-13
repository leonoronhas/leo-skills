# Causes and typical fixes

| Cause | Typical fix |
| --- | --- |
| Data sent for UI the user has not opened: closed dialogs and drawers, collapsed panels, full records where a preview would do | Load it when the UI opens; send a preview and fetch detail on demand |
| Fields, translations or history the screen never shows | Send only what the screen uses |
| Polling or refetching while the tab or screen is hidden, or for a closed picker or tab | Pause while hidden; fetch when opened |
| The same request repeated on every view switch | Conditional caching: a freshness window, or an ETag answered with 304 |
| Independent requests awaited one after another | Issue them together |
| A save, create or delete that waits on a full list refetch | Patch the local cache now; refetch in the background |
