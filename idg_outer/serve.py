#!/usr/bin/env python3
"""
Simple HTTP server for serving the outer app with embedded Angular SPA.

This server:
1. Serves static files from the current directory
2. Falls back to /simulator/index.html for any path under /simulator/ that doesn't exist
   (required for Angular HTML5 routing)
"""

import http.server
import os
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000


class SPAHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        # Check if this is a simulator route that needs SPA fallback
        if self.path.startswith("/simulator/"):
            # Remove query string for file check
            path_without_query = self.path.split("?")[0]
            file_path = "." + path_without_query

            # If the file doesn't exist and it's not a real file extension,
            # serve the simulator's index.html
            if not os.path.exists(file_path):
                ext = os.path.splitext(path_without_query)[1]
                if ext not in [
                    ".js",
                    ".css",
                    ".png",
                    ".jpg",
                    ".svg",
                    ".ico",
                    ".woff",
                    ".woff2",
                    ".ttf",
                    ".json",
                ]:
                    # This is likely an Angular route - serve index.html
                    self.path = "/simulator/index.html"

        return super().do_GET()

    def end_headers(self):
        # Add CORS headers for local development
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()

    def log_message(self, format, *args):
        # Only log non-200 responses or use -v flag for verbose
        if len(args) >= 2 and args[1] != "200":
            super().log_message(format, *args)


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)) or ".")

    with http.server.HTTPServer(("", PORT), SPAHandler) as httpd:
        print(f"Serving at http://localhost:{PORT}")
        print("Press Ctrl+C to stop")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nShutting down...")
