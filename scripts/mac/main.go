package main

import (
	"fmt"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"time"
)

const address = "127.0.0.1:17420"

func serve() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	root := filepath.Join(filepath.Dir(exe), "../Resources/web")
	if _, err := os.Stat(filepath.Join(root, "index.html")); err != nil {
		return err
	}
	if len(os.Args) == 2 && os.Args[1] == "--check" {
        for _, name := range []string{"index.html", "python/0.27.7/kernel.py"} {
            if info, err := os.Stat(filepath.Join(root, name)); err != nil || info.Size() == 0 {
                return fmt.Errorf("missing resource: %s", name)
            }
        }
        fmt.Println("Kinetik macOS resources OK")
        return nil
    }
    listener, err := net.Listen("tcp", address)
	if err != nil {
		client := &http.Client{Timeout: time.Second}
		if resp, pingErr := client.Get("http://" + address + "/"); pingErr == nil {
			resp.Body.Close()
			return exec.Command("/usr/bin/open", "http://"+address+"/").Run()
		}
		return err
	}
	defer listener.Close()
	files := http.FileServer(http.Dir(root))
	server := &http.Server{ReadHeaderTimeout: 5 * time.Second, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != address {
			http.Error(w, "Invalid host", 400)
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
		files.ServeHTTP(w, r)
	})}
	go server.Serve(listener)
	if err := exec.Command("/usr/bin/open", "http://"+address+"/").Run(); err != nil {
		return err
	}
	return exec.Command("/usr/bin/osascript", "-e", `display dialog "Kinetik est ouvert dans votre navigateur. Laissez cette fenêtre ouverte pendant votre session." with title "Kinetik" buttons {"Quitter Kinetik"}`).Run()
}

func main() {
	if err := serve(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		if len(os.Args) > 1 { os.Exit(1) }
		exec.Command("/usr/bin/osascript", "-e", `display alert "Impossible de lancer Kinetik" message "Vérifiez que l’application est complète et que le port local 17420 est disponible."`).Run()
	}
}
