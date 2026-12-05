<?php

namespace App\Controllers;

use App\Helpers\Response;
use App\Models\Categoria;

final class CategoriaController
{
    private Categoria $categorias;

    public function __construct(Categoria $categorias)
    {
        $this->categorias = $categorias;
    }

    public function listar(): string
    {
        $incluirInactivas = !empty($_GET['incluir_inactivas']);

        return Response::ok([
            'categorias' => $this->categorias->todas($incluirInactivas),
        ]);
    }
}
