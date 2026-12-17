{
  description = "Entorno de desarrollo de FIUBA Reviews";

  inputs = {
    devenv-root = {
      url = "file+file:///dev/null";
      flake = false;
    };
    nixpkgs.url = "github:cachix/devenv-nixpkgs/rolling";
    flake-parts.url = "github:hercules-ci/flake-parts";
    devenv.url = "github:cachix/devenv";
    git-hooks = {
      url = "github:cachix/git-hooks.nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  nixConfig = {
    extra-trusted-public-keys = "devenv.cachix.org-1:w1cLUi8dv3hnoSPGAuibQv+f9TZLr6cv/Hm9XgU50cw=";
    extra-substituters = "https://devenv.cachix.org";
  };

  outputs = inputs @ {flake-parts, ...}:
    flake-parts.lib.mkFlake {inherit inputs;} {
      imports = [inputs.devenv.flakeModule];

      systems = [
        "aarch64-darwin"
        "aarch64-linux"
        "x86_64-darwin"
        "x86_64-linux"
      ];

      perSystem = {pkgs, ...}: {
        formatter = pkgs.alejandra;

        devenv.shells.default = {
          packages = with pkgs; [
            tailwindcss-language-server
            vscode-css-languageserver
          ];

          languages.javascript = {
            enable = true;
            package = pkgs.nodejs_26;
            pnpm.enable = true;
            lsp = {
              enable = true;
              package = pkgs.vtsls;
            };
          };

          git-hooks.hooks = {
            commitizen.enable = true;
            oxfmt = {
              enable = true;
              settings = {
                binPath = "./node_modules/.bin/oxfmt";
                mode = "check";
              };
              types_or = [];
              args = ["--no-error-on-unmatched-pattern"];
            };
          };
        };
      };
    };
}
