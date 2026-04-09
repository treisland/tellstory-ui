# Embedding

Embed your TellStory game on any website using an iframe.

## Getting the Embed Code

1. Click **Export** in the toolbar
2. Select **Embed Code**
3. Copy the generated iframe snippet

## The Snippet

```html
<iframe src="https://your-host.com/your-story.html"
        width="800" height="600"
        frameborder="0"
        allowfullscreen></iframe>
```

## Hosting Your Story

Before embedding, you need to host the exported HTML file somewhere accessible:

| Platform | How |
|----------|-----|
| **GitHub Pages** | Push the HTML file to a `gh-pages` branch |
| **Netlify** | Drag and drop the file to deploy |
| **Vercel** | Deploy as a static file |
| **Your server** | Upload to any web server |

!!! warning
    The exported HTML file must be served over `http://` or `https://`. Opening from `file://` works locally but cannot be embedded on other sites.

## Responsive Embedding

For responsive sizing, wrap the iframe in a container:

```html
<div style="position: relative; width: 100%; padding-bottom: 56.25%; height: 0;">
  <iframe src="your-story.html"
          style="position: absolute; top: 0; left: 0; width: 100%; height: 100%;"
          frameborder="0"
          allowfullscreen></iframe>
</div>
```

The `56.25%` padding-bottom creates a 16:9 aspect ratio container that scales with the page width.

## Tips

- Use the **HTML Game** export for designed stories, **HTML Story** for text-only
- Test the embed on both desktop and mobile
- The embedded game handles its own 16:9 letterboxing within the iframe
