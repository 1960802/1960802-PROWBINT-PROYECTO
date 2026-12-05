<?php

namespace App\Core;

use ReflectionClass;
use ReflectionNamedType;
use RuntimeException;

/**
 * Contenedor de dependencias minimalista (sin frameworks).
 *
 * Permite registrar fabricas y resolver clases por tipo. Los controladores
 * reciben sus modelos por constructor, de modo que se pueden sustituir por
 * dobles de prueba sin modificar la clase que los usa.
 */
final class Container
{
    /** @var array<string, callable> */
    private array $bindings = [];

    public function bind(string $id, callable $factory): void
    {
        $this->bindings[$id] = $factory;
    }

    public function make(string $id): object
    {
        if (isset($this->bindings[$id])) {
            return ($this->bindings[$id])($this);
        }

        $reflection = new ReflectionClass($id);

        if (!$reflection->isInstantiable()) {
            throw new RuntimeException("No se puede instanciar {$id}.");
        }

        $constructor = $reflection->getConstructor();

        if ($constructor === null || $constructor->getNumberOfParameters() === 0) {
            return $reflection->newInstance();
        }

        $dependencias = [];

        foreach ($constructor->getParameters() as $parametro) {
            $tipo = $parametro->getType();

            if ($tipo instanceof ReflectionNamedType && !$tipo->isBuiltin()) {
                $dependencias[] = $this->make($tipo->getName());
                continue;
            }

            if ($parametro->isDefaultValueAvailable()) {
                $dependencias[] = $parametro->getDefaultValue();
                continue;
            }

            throw new RuntimeException(
                "No se pudo resolver el parametro \${$parametro->getName()} de {$id}."
            );
        }

        return $reflection->newInstanceArgs($dependencias);
    }
}
