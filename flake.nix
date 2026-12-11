{
  description = "graft-godot";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs = { nixpkgs, ... }:
    let
      systems = [ "x86_64-linux" "aarch64-linux" "x86_64-darwin" "aarch64-darwin" ];
      forAll = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
    in
    {
      devShells = forAll (pkgs: {
        default = pkgs.mkShell {
          # Same tools AFE itself needs (node, just) plus git and the Nix language servers. Add the repo's own tools here.
          packages = [
            pkgs.nodejs_26
            pkgs.just
            pkgs.git
            pkgs.nil
            pkgs.nixd
          ];
        };
      });
    };
}
